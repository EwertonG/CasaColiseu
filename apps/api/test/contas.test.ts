import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FechamentoDoMes } from '@casacoliseu/shared';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { criarUsuario, entrar, limparContas, limparUsuarios } from './helpers';

const app = createApp();
const MES = '/contas/2099/1';

type Usuario = Awaited<ReturnType<typeof criarUsuario>>;
let admin: Usuario;
let morador: Usuario;
let outro: Usuario;
let cookieAdmin: string;
let cookieMorador: string;

beforeEach(async () => {
  [admin, morador, outro] = await Promise.all([
    criarUsuario({ perfil: 'ADMIN' }),
    criarUsuario(),
    criarUsuario(),
  ]);
  [cookieAdmin, cookieMorador] = await Promise.all([
    entrar(app, admin.usuario),
    entrar(app, morador.usuario),
  ]);
});

afterEach(async () => {
  await limparContas();
  await limparUsuarios();
});
afterAll(() => prisma.$disconnect());

function lancar(tipo: string, corpo: object, cookie = cookieAdmin) {
  return request(app).put(`${MES}/fixas/${tipo}`).set('Cookie', cookie).send(corpo);
}

const deQuem = (mes: FechamentoDoMes, id: string) =>
  mes.resultado.moradores.find((m) => m.moradorId === id)!;

describe('GET /contas/:ano/:mes', () => {
  it('exige login', async () => {
    expect((await request(app).get(MES)).status).toBe(401);
  });

  it('mês sem contas aparece como não iniciado, com as 5 contas sugeridas para os ativos', async () => {
    const res = await request(app).get(MES).set('Cookie', cookieMorador);
    const mes: FechamentoDoMes = res.body;

    expect(res.status).toBe(200);
    expect(mes.status).toBe('NAO_INICIADO');
    expect(mes.contasFixas.map((c) => c.tipo)).toEqual([
      'ALUGUEL',
      'LUZ',
      'AGUA',
      'INTERNET',
      'CAIXINHA',
    ]);
    expect(mes.contasFixas.every((c) => !c.lancada)).toBe(true);
    const ids = mes.contasFixas[0].participantes.map((p) => p.moradorId);
    expect(ids).toEqual(expect.arrayContaining([admin.id, morador.id, outro.id]));
  });

  it('recusa mês inválido', async () => {
    const res = await request(app).get('/contas/2099/13').set('Cookie', cookieMorador);
    expect(res.status).toBe(400);
  });
});

describe('contas fixas', () => {
  it('admin lança a conta e cada um vê quanto paga', async () => {
    const res = await lancar('LUZ', {
      valor: 10001,
      participantes: [{ moradorId: morador.id }, { moradorId: outro.id }],
    });
    expect(res.status).toBe(200);

    const mes: FechamentoDoMes = (await request(app).get(MES).set('Cookie', cookieMorador)).body;
    expect(mes.status).toBe('ABERTO');
    expect(deQuem(mes, morador.id).contasFixas.LUZ + deQuem(mes, outro.id).contasFixas.LUZ).toBe(
      10001,
    );
    expect(deQuem(mes, admin.id).contasFixas.LUZ).toBe(0);
    expect(mes.contasFixas.find((c) => c.tipo === 'LUZ')).toMatchObject({
      valor: 10001,
      lancada: true,
    });
  });

  it('aluguel com valor fixo para um morador', async () => {
    await lancar('ALUGUEL', {
      valor: 100000,
      participantes: [
        { moradorId: admin.id },
        { moradorId: morador.id },
        { moradorId: outro.id, valorFixo: 20000 },
      ],
    });
    const mes: FechamentoDoMes = (await request(app).get(MES).set('Cookie', cookieAdmin)).body;
    expect(deQuem(mes, outro.id).contasFixas.ALUGUEL).toBe(20000);
    expect(deQuem(mes, admin.id).contasFixas.ALUGUEL).toBe(40000);
  });

  it('lançar de novo substitui valor e participantes', async () => {
    await lancar('AGUA', { valor: 3000, participantes: [{ moradorId: morador.id }] });
    await lancar('AGUA', {
      valor: 6000,
      participantes: [{ moradorId: morador.id }, { moradorId: outro.id }],
    });
    const mes: FechamentoDoMes = (await request(app).get(MES).set('Cookie', cookieAdmin)).body;
    expect(deQuem(mes, morador.id).contasFixas.AGUA).toBe(3000);
    expect(deQuem(mes, outro.id).contasFixas.AGUA).toBe(3000);
  });

  it('morador comum não lança conta fixa', async () => {
    const res = await lancar('LUZ', { valor: 1000, participantes: [] }, cookieMorador);
    expect(res.status).toBe(403);
  });

  it('recusa conta inválida', async () => {
    const respostas = await Promise.all([
      lancar('GAS', { valor: 1000, participantes: [] }),
      lancar('LUZ', { valor: 10.5, participantes: [{ moradorId: morador.id }] }),
      lancar('LUZ', { valor: 1000, participantes: [] }),
      lancar('ALUGUEL', { valor: 100, participantes: [{ moradorId: morador.id, valorFixo: 200 }] }),
      lancar('LUZ', { valor: 1000, participantes: [{ moradorId: 'nao-existe' }] }),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([400, 400, 400, 400, 400]);
    expect(respostas[3].body.erro).toMatch(/valores fixos/);
  });

  it('não aceita morador inativo na conta', async () => {
    const inativo = await criarUsuario({ ativo: false });
    const res = await lancar('LUZ', { valor: 1000, participantes: [{ moradorId: inativo.id }] });
    expect(res.status).toBe(400);
  });
});

describe('fechar e reabrir o mês', () => {
  it('fechar trava os valores, mesmo que um morador seja desativado depois', async () => {
    await lancar('INTERNET', {
      valor: 9000,
      participantes: [{ moradorId: morador.id }, { moradorId: outro.id }],
    });
    const fechar = await request(app).post(`${MES}/fechar`).set('Cookie', cookieAdmin);
    expect(fechar.status).toBe(200);
    expect(fechar.body.status).toBe('FECHADO');

    await prisma.user.update({ where: { id: outro.id }, data: { ativo: false } });
    const mes: FechamentoDoMes = (await request(app).get(MES).set('Cookie', cookieMorador)).body;
    expect(mes.status).toBe('FECHADO');
    expect(mes.fechadoEm).not.toBeNull();
    expect(deQuem(mes, outro.id).contasFixas.INTERNET).toBe(4500);

    const alterar = await lancar('INTERNET', {
      valor: 1,
      participantes: [{ moradorId: morador.id }],
    });
    expect(alterar.status).toBe(409);
  });

  it('reabrir permite alterar de novo', async () => {
    await lancar('LUZ', { valor: 1000, participantes: [{ moradorId: morador.id }] });
    await request(app).post(`${MES}/fechar`).set('Cookie', cookieAdmin);

    const reabrir = await request(app).post(`${MES}/reabrir`).set('Cookie', cookieAdmin);
    expect(reabrir.body.status).toBe('ABERTO');
    expect(
      (await lancar('LUZ', { valor: 2000, participantes: [{ moradorId: morador.id }] })).status,
    ).toBe(200);
  });

  it('não fecha mês sem contas nem fecha duas vezes', async () => {
    expect((await request(app).post(`${MES}/fechar`).set('Cookie', cookieAdmin)).status).toBe(404);
    await lancar('LUZ', { valor: 1000, participantes: [{ moradorId: morador.id }] });
    await request(app).post(`${MES}/fechar`).set('Cookie', cookieAdmin);
    expect((await request(app).post(`${MES}/fechar`).set('Cookie', cookieAdmin)).status).toBe(409);
  });

  it('só o admin fecha e reabre', async () => {
    await lancar('LUZ', { valor: 1000, participantes: [{ moradorId: morador.id }] });
    const respostas = await Promise.all([
      request(app).post(`${MES}/fechar`).set('Cookie', cookieMorador),
      request(app).post(`${MES}/reabrir`).set('Cookie', cookieMorador),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([403, 403]);
  });
});

describe('Pix de quem recebe', () => {
  it('admin configura e todos veem, inclusive dentro do mês', async () => {
    const salvar = await request(app)
      .put('/contas/pix')
      .set('Cookie', cookieAdmin)
      .send({ nomeRecebedor: '  Tesoureiro da casa ', chavePix: 'chave-de-teste' });
    expect(salvar.status).toBe(200);

    const pix = await request(app).get('/contas/pix').set('Cookie', cookieMorador);
    expect(pix.body.pix).toEqual({
      nomeRecebedor: 'Tesoureiro da casa',
      chavePix: 'chave-de-teste',
    });
    const mes: FechamentoDoMes = (await request(app).get(MES).set('Cookie', cookieMorador)).body;
    expect(mes.pix?.chavePix).toBe('chave-de-teste');
  });

  it('sem configuração, o Pix vem vazio', async () => {
    const pix = await request(app).get('/contas/pix').set('Cookie', cookieMorador);
    expect(pix.body.pix).toBeNull();
  });

  it('só o admin configura, e com dados válidos', async () => {
    const respostas = await Promise.all([
      request(app)
        .put('/contas/pix')
        .set('Cookie', cookieMorador)
        .send({ nomeRecebedor: 'Alguém', chavePix: 'chave' }),
      request(app)
        .put('/contas/pix')
        .set('Cookie', cookieAdmin)
        .send({ nomeRecebedor: '', chavePix: '' }),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([403, 400]);
  });
});

describe('acerto da conta do mês', () => {
  function acertar(moradorId: string, acertado: boolean, cookie = cookieAdmin) {
    return request(app).put(`${MES}/acertos/${moradorId}`).set('Cookie', cookie).send({ acertado });
  }

  it('admin marca e desmarca quem já acertou, mesmo com o mês fechado', async () => {
    await lancar('LUZ', { valor: 1000, participantes: [{ moradorId: morador.id }] });
    await request(app).post(`${MES}/fechar`).set('Cookie', cookieAdmin);

    const marcar = await acertar(morador.id, true);
    expect(marcar.status).toBe(200);
    expect(marcar.body.acertados).toEqual([morador.id]);

    const mes: FechamentoDoMes = (await request(app).get(MES).set('Cookie', cookieMorador)).body;
    expect(mes.acertados).toEqual([morador.id]);

    const desmarcar = await acertar(morador.id, false);
    expect(desmarcar.body.acertados).toEqual([]);
  });

  it('marcar duas vezes não duplica', async () => {
    await lancar('LUZ', { valor: 1000, participantes: [{ moradorId: morador.id }] });
    await acertar(morador.id, true);
    const res = await acertar(morador.id, true);
    expect(res.body.acertados).toEqual([morador.id]);
  });

  it('só o admin marca, e só em mês com contas', async () => {
    expect((await acertar(morador.id, true)).status).toBe(404);
    await lancar('LUZ', { valor: 1000, participantes: [{ moradorId: morador.id }] });
    expect((await acertar(morador.id, true, cookieMorador)).status).toBe(403);
    expect((await acertar('nao-existe', true)).status).toBe(404);
  });
});
