import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeSaoPaulo, segundaDaSemana, somarDias } from '@casacoliseu/shared';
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

describe('pedidos de troca', () => {
  it('exige login nas rotas de troca', async () => {
    const respostas = await Promise.all([
      request(app).get('/maquina/trocas'),
      request(app)
        .post('/maquina/trocas')
        .send({ meuDia: '2026-12-01', comMoradorId: 'x', diaDele: '2026-12-02' }),
      request(app).post('/maquina/trocas/id-qualquer/aceitar'),
      request(app).post('/maquina/trocas/id-qualquer/recusar'),
      request(app).post('/maquina/trocas/id-qualquer/cancelar'),
    ]);

    expect(respostas.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
  });

  it('aceita pedido de troca atualizando as duas datas em transação e preservando segundo morador', async () => {
    const segundaFutura = segundaDaSemana(somarDias(hojeSaoPaulo(), 7));
    const terca = somarDias(segundaFutura, 1);
    const quinta = somarDias(segundaFutura, 3);

    const [thiago, pedro, rafael] = await Promise.all([
      criarUsuario({ nome: 'Thiago' }),
      criarUsuario({ nome: 'Pedro' }),
      criarUsuario({ nome: 'Rafael' }),
    ]);
    const [cookieThiago, cookieRafael] = await Promise.all([
      cookieDe(thiago.usuario),
      cookieDe(rafael.usuario),
    ]);

    await request(app)
      .put(`/maquina/dia/${terca}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [thiago.id, pedro.id] });
    await request(app)
      .put(`/maquina/dia/${quinta}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [rafael.id] });

    const criacao = await request(app).post('/maquina/trocas').set('Cookie', cookieThiago).send({
      meuDia: terca,
      comMoradorId: rafael.id,
      diaDele: quinta,
    });
    expect(criacao.status).toBe(201);
    const pedidoId = criacao.body.pedido.id as string;

    const listaRafael = await request(app).get('/maquina/trocas').set('Cookie', cookieRafael);
    expect(listaRafael.body.recebidos).toHaveLength(1);
    expect(listaRafael.body.enviados).toHaveLength(0);

    const listaThiago = await request(app).get('/maquina/trocas').set('Cookie', cookieThiago);
    expect(listaThiago.body.enviados).toHaveLength(1);
    expect(listaThiago.body.recebidos).toHaveLength(0);

    const aceite = await request(app)
      .post(`/maquina/trocas/${pedidoId}/aceitar`)
      .set('Cookie', cookieRafael);
    expect(aceite.status).toBe(200);
    expect(aceite.body.pedido.status).toBe('ACEITO');

    const semana = await request(app)
      .get(`/maquina/semana?inicio=${segundaFutura}`)
      .set('Cookie', cookieRafael);
    expect(semana.body.dias[1].moradores).toEqual([
      { id: pedro.id, nome: 'Pedro' },
      { id: rafael.id, nome: 'Rafael' },
    ]);
    expect(semana.body.dias[3].moradores).toEqual([{ id: thiago.id, nome: 'Thiago' }]);

    const listaDepois = await request(app).get('/maquina/trocas').set('Cookie', cookieRafael);
    expect(listaDepois.body.recebidos).toHaveLength(0);
  });

  it('recusar ou cancelar pedido não altera a escala', async () => {
    const segundaFutura = segundaDaSemana(somarDias(hojeSaoPaulo(), 7));
    const seg = segundaFutura;
    const qua = somarDias(segundaFutura, 2);

    const [bruno, lucas] = await Promise.all([
      criarUsuario({ nome: 'Bruno' }),
      criarUsuario({ nome: 'Lucas' }),
    ]);
    const [cookieBruno, cookieLucas] = await Promise.all([
      cookieDe(bruno.usuario),
      cookieDe(lucas.usuario),
    ]);

    await request(app)
      .put(`/maquina/dia/${seg}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [bruno.id] });
    await request(app)
      .put(`/maquina/dia/${qua}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [lucas.id] });

    const p1 = await request(app).post('/maquina/trocas').set('Cookie', cookieBruno).send({
      meuDia: seg,
      comMoradorId: lucas.id,
      diaDele: qua,
    });
    const recusa = await request(app)
      .post(`/maquina/trocas/${p1.body.pedido.id}/recusar`)
      .set('Cookie', cookieLucas);
    expect(recusa.status).toBe(200);
    expect(recusa.body.pedido.status).toBe('RECUSADO');

    const p2 = await request(app).post('/maquina/trocas').set('Cookie', cookieBruno).send({
      meuDia: seg,
      comMoradorId: lucas.id,
      diaDele: qua,
    });
    const cancelamento = await request(app)
      .post(`/maquina/trocas/${p2.body.pedido.id}/cancelar`)
      .set('Cookie', cookieBruno);
    expect(cancelamento.status).toBe(200);
    expect(cancelamento.body.pedido.status).toBe('CANCELADO');

    const semana = await request(app)
      .get(`/maquina/semana?inicio=${segundaFutura}`)
      .set('Cookie', cookieBruno);
    expect(semana.body.dias[0].moradores).toEqual([{ id: bruno.id, nome: 'Bruno' }]);
    expect(semana.body.dias[2].moradores).toEqual([{ id: lucas.id, nome: 'Lucas' }]);
  });

  it('garante que só o destinatário aceita/recusa e só o solicitante cancela', async () => {
    const d1 = somarDias(hojeSaoPaulo(), 2);
    const d2 = somarDias(hojeSaoPaulo(), 4);

    const [a, b, terceiro] = await Promise.all([
      criarUsuario({ nome: 'Ana' }),
      criarUsuario({ nome: 'Bia' }),
      criarUsuario({ nome: 'Caio' }),
    ]);
    const [cookieA, cookieB, cookieTerceiro] = await Promise.all([
      cookieDe(a.usuario),
      cookieDe(b.usuario),
      cookieDe(terceiro.usuario),
    ]);

    await request(app)
      .put(`/maquina/dia/${d1}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [a.id] });
    await request(app)
      .put(`/maquina/dia/${d2}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [b.id] });

    const res = await request(app).post('/maquina/trocas').set('Cookie', cookieA).send({
      meuDia: d1,
      comMoradorId: b.id,
      diaDele: d2,
    });
    const id = res.body.pedido.id as string;

    expect(
      (await request(app).post(`/maquina/trocas/${id}/aceitar`).set('Cookie', cookieA)).status,
    ).toBe(403);
    expect(
      (await request(app).post(`/maquina/trocas/${id}/recusar`).set('Cookie', cookieTerceiro))
        .status,
    ).toBe(403);
    expect(
      (await request(app).post(`/maquina/trocas/${id}/cancelar`).set('Cookie', cookieB)).status,
    ).toBe(403);
    expect(
      (await request(app).post(`/maquina/trocas/${id}/cancelar`).set('Cookie', cookieTerceiro))
        .status,
    ).toBe(403);
  });

  it('valida regras de negócio da criação de troca e duplicidade', async () => {
    const ontem = somarDias(hojeSaoPaulo(), -1);
    const d1 = somarDias(hojeSaoPaulo(), 1);
    const d2 = somarDias(hojeSaoPaulo(), 3);

    const [a, b, inativo] = await Promise.all([
      criarUsuario({ nome: 'Ana' }),
      criarUsuario({ nome: 'Bia' }),
      criarUsuario({ nome: 'Inativo', ativo: false }),
    ]);
    const [cookieA, cookieB] = await Promise.all([cookieDe(a.usuario), cookieDe(b.usuario)]);

    await request(app)
      .put(`/maquina/dia/${ontem}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [a.id] });
    await request(app)
      .put(`/maquina/dia/${d1}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [a.id] });
    await request(app)
      .put(`/maquina/dia/${d2}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [b.id] });

    const consigoMesmo = await request(app).post('/maquina/trocas').set('Cookie', cookieA).send({
      meuDia: d1,
      comMoradorId: a.id,
      diaDele: d2,
    });
    expect(consigoMesmo.status).toBe(400);

    const diaPassado = await request(app).post('/maquina/trocas').set('Cookie', cookieA).send({
      meuDia: ontem,
      comMoradorId: b.id,
      diaDele: d2,
    });
    expect(diaPassado.status).toBe(400);

    const solicitanteForaDoDia = await request(app)
      .post('/maquina/trocas')
      .set('Cookie', cookieA)
      .send({
        meuDia: d2,
        comMoradorId: b.id,
        diaDele: d1,
      });
    expect(solicitanteForaDoDia.status).toBe(400);

    const destinatarioForaDoDia = await request(app)
      .post('/maquina/trocas')
      .set('Cookie', cookieA)
      .send({
        meuDia: d1,
        comMoradorId: admin.id,
        diaDele: d2,
      });
    expect(destinatarioForaDoDia.status).toBe(400);

    const comInativo = await request(app).post('/maquina/trocas').set('Cookie', cookieA).send({
      meuDia: d1,
      comMoradorId: inativo.id,
      diaDele: d2,
    });
    expect(comInativo.status).toBe(400);

    const primeiro = await request(app).post('/maquina/trocas').set('Cookie', cookieA).send({
      meuDia: d1,
      comMoradorId: b.id,
      diaDele: d2,
    });
    expect(primeiro.status).toBe(201);

    const duplicadoMesmaDirecao = await request(app)
      .post('/maquina/trocas')
      .set('Cookie', cookieA)
      .send({
        meuDia: d1,
        comMoradorId: b.id,
        diaDele: d2,
      });
    expect(duplicadoMesmaDirecao.status).toBe(409);

    const duplicadoDirecaoInversa = await request(app)
      .post('/maquina/trocas')
      .set('Cookie', cookieB)
      .send({
        meuDia: d2,
        comMoradorId: a.id,
        diaDele: d1,
      });
    expect(duplicadoDirecaoInversa.status).toBe(409);
  });

  it('retorna 409 ao aceitar se a escala mudou antes do aceite', async () => {
    const segundaFutura = segundaDaSemana(somarDias(hojeSaoPaulo(), 7));
    const d1 = segundaFutura;
    const d2 = somarDias(segundaFutura, 2);

    const [thiago, rafael, outro] = await Promise.all([
      criarUsuario({ nome: 'Thiago' }),
      criarUsuario({ nome: 'Rafael' }),
      criarUsuario({ nome: 'Outro' }),
    ]);
    const [cookieThiago, cookieRafael] = await Promise.all([
      cookieDe(thiago.usuario),
      cookieDe(rafael.usuario),
    ]);

    await request(app)
      .put(`/maquina/dia/${d1}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [thiago.id] });
    await request(app)
      .put(`/maquina/dia/${d2}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [rafael.id] });

    const pedido = await request(app).post('/maquina/trocas').set('Cookie', cookieThiago).send({
      meuDia: d1,
      comMoradorId: rafael.id,
      diaDele: d2,
    });

    await request(app)
      .put(`/maquina/dia/${d1}`)
      .set('Cookie', cookieAdmin)
      .send({ moradorIds: [outro.id] });

    const aceite = await request(app)
      .post(`/maquina/trocas/${pedido.body.pedido.id}/aceitar`)
      .set('Cookie', cookieRafael);

    expect(aceite.status).toBe(409);
    expect(aceite.body.erro).toMatch(/escala mudou/i);

    const semana = await request(app)
      .get(`/maquina/semana?inicio=${segundaFutura}`)
      .set('Cookie', cookieRafael);
    expect(semana.body.dias[0].moradores).toEqual([{ id: outro.id, nome: 'Outro' }]);
    expect(semana.body.dias[2].moradores).toEqual([{ id: rafael.id, nome: 'Rafael' }]);
  });
});
