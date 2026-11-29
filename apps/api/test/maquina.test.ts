import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeSaoPaulo, segundaDaSemana } from '@casacoliseu/shared';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { COOKIE_SESSAO } from '../src/lib/sessao';
import { SENHA_TESTE, criarUsuario, limparMaquina, limparUsuarios } from './helpers';

const app = createApp();

async function cookieDe(usuario: string, senha = SENHA_TESTE) {
  const res = await request(app).post('/auth/login').send({ login: usuario, senha });
  const valor = res.headers['set-cookie'] as string[] | string | undefined;
  const cookies = Array.isArray(valor) ? valor : valor ? [valor] : [];
  const sessao = cookies.find((c) => c.startsWith(`${COOKIE_SESSAO}=`));
  if (!sessao) throw new Error(`Login falhou para ${usuario}: ${res.status}`);
  return sessao.split(';')[0];
}

let admin: Awaited<ReturnType<typeof criarUsuario>>;
let cookieAdmin: string;

beforeEach(async () => {
  admin = await criarUsuario({ nome: 'Admin', perfil: 'ADMIN' });
  cookieAdmin = await cookieDe(admin.usuario);
});

afterEach(async () => {
  await limparMaquina();
  await limparUsuarios();
});

afterAll(() => prisma.$disconnect());

describe('permissões da escala', () => {
  it('exige login em todas as rotas', async () => {
    const respostas = await Promise.all([
      request(app).get('/maquina/semana'),
      request(app).put('/maquina/dia/2026-11-02').send({ moradorIds: [] }),
      request(app).put('/maquina/padrao/1').send({ moradorIds: [] }),
    ]);

    expect(respostas.map((r) => r.status)).toEqual([401, 401, 401]);
  });

  it('barra morador comum ao alterar dia ou escala padrão', async () => {
    const morador = await criarUsuario({ nome: 'Bruno' });
    const cookieMorador = await cookieDe(morador.usuario);

    const [resDia, resPadrao] = await Promise.all([
      request(app)
        .put('/maquina/dia/2026-11-02')
        .set('Cookie', cookieMorador)
        .send({ moradorIds: [morador.id] }),
      request(app)
        .put('/maquina/padrao/1')
        .set('Cookie', cookieMorador)
        .send({ moradorIds: [morador.id] }),
    ]);

    expect(resDia.status).toBe(403);
    expect(resPadrao.status).toBe(403);
  });
});

describe('escala da semana e escala padrão', () => {
  it('gera a semana a partir da escala padrão e normaliza inicio para segunda-feira', async () => {
    const [pedro, vitor, rafael] = await Promise.all([
      criarUsuario({ nome: 'Pedro' }),
      criarUsuario({ nome: 'Vitor' }),
      criarUsuario({ nome: 'Rafael' }),
    ]);
    const cookieRafael = await cookieDe(rafael.usuario);

    await request(app)
      .put('/maquina/padrao/1')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [vitor.id, pedro.id] });
    await request(app)
      .put('/maquina/padrao/4')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [rafael.id] });

    const res = await request(app)
      .get('/maquina/semana?inicio=2026-11-05')
      .set('Cookie', cookieRafael);

    expect(res.status).toBe(200);
    expect(res.body.inicio).toBe('2026-11-02');
    expect(res.body.fim).toBe('2026-11-08');
    expect(res.body.dias).toHaveLength(7);
    expect(res.body.dias[0]).toEqual({
      data: '2026-11-02',
      diaSemana: 1,
      moradores: [
        { id: pedro.id, nome: 'Pedro' },
        { id: vitor.id, nome: 'Vitor' },
      ],
    });
    expect(res.body.dias[3]).toEqual({
      data: '2026-11-05',
      diaSemana: 4,
      moradores: [{ id: rafael.id, nome: 'Rafael' }],
    });
    expect(res.body.dias[6]).toEqual({
      data: '2026-11-08',
      diaSemana: 7,
      moradores: [],
    });
  });

  it('usa a semana atual quando inicio não é informado', async () => {
    const res = await request(app).get('/maquina/semana').set('Cookie', cookieAdmin);

    expect(res.status).toBe(200);
    expect(res.body.inicio).toBe(segundaDaSemana(hojeSaoPaulo()));
    expect(res.body.dias).toHaveLength(7);
  });

  it('não exibe morador inativo na escala', async () => {
    const [pedro, vitor] = await Promise.all([
      criarUsuario({ nome: 'Pedro' }),
      criarUsuario({ nome: 'Vitor' }),
    ]);

    await request(app)
      .put('/maquina/padrao/2')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [pedro.id, vitor.id] });

    await request(app).get('/maquina/semana?inicio=2026-11-02').set('Cookie', cookieAdmin);

    await prisma.user.update({ where: { id: vitor.id }, data: { ativo: false } });

    const semanaGerada = await request(app)
      .get('/maquina/semana?inicio=2026-11-02')
      .set('Cookie', cookieAdmin);
    expect(semanaGerada.body.dias[1].moradores).toEqual([{ id: pedro.id, nome: 'Pedro' }]);

    const novaSemana = await request(app)
      .get('/maquina/semana?inicio=2026-11-09')
      .set('Cookie', cookieAdmin);
    expect(novaSemana.body.dias[1].moradores).toEqual([{ id: pedro.id, nome: 'Pedro' }]);
  });

  it('permite ao admin alterar um dia específico sem afetar a escala padrão', async () => {
    const [pedro, lucas] = await Promise.all([
      criarUsuario({ nome: 'Pedro' }),
      criarUsuario({ nome: 'Lucas' }),
    ]);

    await request(app)
      .put('/maquina/padrao/1')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [pedro.id] });

    await request(app).get('/maquina/semana?inicio=2026-11-02').set('Cookie', cookieAdmin);

    const alteracao = await request(app)
      .put('/maquina/dia/2026-11-02')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [lucas.id] });

    expect(alteracao.status).toBe(200);
    expect(alteracao.body.dia).toEqual({
      data: '2026-11-02',
      diaSemana: 1,
      moradores: [{ id: lucas.id, nome: 'Lucas' }],
    });

    const outraSemana = await request(app)
      .get('/maquina/semana?inicio=2026-11-09')
      .set('Cookie', cookieAdmin);
    expect(outraSemana.body.dias[0].moradores).toEqual([{ id: pedro.id, nome: 'Pedro' }]);
  });

  it('valida no máximo 2 moradores e rejeita ids inativos, inexistentes ou datas inválidas', async () => {
    const [a, b, c, inativo] = await Promise.all([
      criarUsuario({ nome: 'Ana' }),
      criarUsuario({ nome: 'Bruno' }),
      criarUsuario({ nome: 'Carlos' }),
      criarUsuario({ nome: 'Inativo', ativo: false }),
    ]);

    const maisDeDois = await request(app)
      .put('/maquina/dia/2026-11-02')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [a.id, b.id, c.id] });
    expect(maisDeDois.status).toBe(400);

    const repetido = await request(app)
      .put('/maquina/dia/2026-11-02')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [a.id, a.id] });
    expect(repetido.status).toBe(400);

    const comInativo = await request(app)
      .put('/maquina/padrao/1')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [inativo.id] });
    expect(comInativo.status).toBe(400);

    const comInexistente = await request(app)
      .put('/maquina/dia/2026-11-02')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: ['morador-que-nao-existe'] });
    expect(comInexistente.status).toBe(400);

    const dataInvalida = await request(app)
      .put('/maquina/dia/2026-02-31')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [] });
    expect(dataInvalida.status).toBe(400);

    const diaSemanaInvalido = await request(app)
      .put('/maquina/padrao/8')
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [] });
    expect(diaSemanaInvalido.status).toBe(400);
  });
});
