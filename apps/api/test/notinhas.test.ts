import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FechamentoDoMes, Notinha } from '@casacoliseu/shared';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { criarUsuario, entrar, limparContas, limparUsuarios } from './helpers';

const app = createApp();

type Usuario = Awaited<ReturnType<typeof criarUsuario>>;
let admin: Usuario;
let morador: Usuario;
let outro: Usuario;
let cookieAdmin: string;
let cookieMorador: string;
let cookieOutro: string;

beforeEach(async () => {
  [admin, morador, outro] = await Promise.all([
    criarUsuario({ perfil: 'ADMIN' }),
    criarUsuario(),
    criarUsuario(),
  ]);
  [cookieAdmin, cookieMorador, cookieOutro] = await Promise.all([
    entrar(app, admin.usuario),
    entrar(app, morador.usuario),
    entrar(app, outro.usuario),
  ]);
});

afterEach(async () => {
  await prisma.notinha.deleteMany();
  await limparContas();
  await limparUsuarios();
});
afterAll(() => prisma.$disconnect());

function gasto(extra: Record<string, unknown> = {}) {
  return {
    descricao: 'Carnes do churrasco',
    valor: 9000,
    data: '2099-03-10',
    participantes: [
      { moradorId: morador.id, cotas: 1 },
      { moradorId: outro.id, cotas: 1 },
      { moradorId: admin.id, cotas: 1 },
    ],
    ...extra,
  };
}

async function enviar(cookie: string, corpo: object) {
  const res = await request(app).post('/notinhas').set('Cookie', cookie).send(corpo);
  return { status: res.status, body: res.body, notinha: res.body.notinha as Notinha };
}

async function mes(ano: number, m: number): Promise<FechamentoDoMes> {
  return (await request(app).get(`/contas/${ano}/${m}`).set('Cookie', cookieMorador)).body;
}

const de = (f: FechamentoDoMes, id: string) =>
  f.resultado.moradores.find((m) => m.moradorId === id)!;

describe('morador envia gasto', () => {
  it('fica aguardando e ainda não entra na conta de ninguém', async () => {
    const { status, notinha } = await enviar(cookieMorador, gasto());

    expect(status).toBe(201);
    expect(notinha).toMatchObject({
      status: 'AGUARDANDO',
      pagador: { id: morador.id },
      enviadaPor: { id: morador.id },
      lancamentos: [],
    });
    expect((await mes(2099, 3)).resultado.totais.debito).toBe(0);
  });

  it('o morador sempre aparece como quem pagou, mesmo se tentar outro pagador ou a caixinha', async () => {
    const { notinha } = await enviar(
      cookieMorador,
      gasto({ pagadorId: outro.id, pagaPelaCaixinha: true }),
    );
    expect(notinha.pagador?.id).toBe(morador.id);
    expect(notinha.pagaPelaCaixinha).toBe(false);
  });

  it('preenche cotas, convidados com observação e parcelas', async () => {
    const { notinha } = await enviar(
      cookieMorador,
      gasto({
        participantes: [{ moradorId: morador.id, cotas: 2 }],
        convidados: 3,
        observacaoConvidados: '  Primo e dois amigos ',
        parcelas: 3,
      }),
    );
    expect(notinha).toMatchObject({
      convidados: 3,
      observacaoConvidados: 'Primo e dois amigos',
      parcelas: 3,
      participantes: [{ moradorId: morador.id, cotas: 2 }],
    });
  });

  it('valida os campos', async () => {
    const respostas = await Promise.all([
      enviar(cookieMorador, gasto({ descricao: 'x' })),
      enviar(cookieMorador, gasto({ valor: 0 })),
      enviar(cookieMorador, gasto({ data: '2099-02-30' })),
      enviar(cookieMorador, gasto({ participantes: [] })),
      enviar(cookieMorador, gasto({ participantes: [{ moradorId: morador.id, cotas: 0 }] })),
      enviar(cookieMorador, gasto({ parcelas: 30 })),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([400, 400, 400, 400, 400, 400]);
  });

  it('recusa participante inativo', async () => {
    const inativo = await criarUsuario({ ativo: false });
    const { status } = await enviar(
      cookieMorador,
      gasto({ participantes: [{ moradorId: inativo.id, cotas: 1 }] }),
    );
    expect(status).toBe(400);
  });

  it('morador vê só os próprios gastos; o admin vê todos', async () => {
    await enviar(cookieMorador, gasto());
    await enviar(cookieOutro, gasto());

    const meus = await request(app).get('/notinhas').set('Cookie', cookieMorador);
    expect(meus.body.notinhas).toHaveLength(1);
    expect(meus.body.notinhas[0].enviadaPor.id).toBe(morador.id);

    const todos = await request(app).get('/notinhas?status=AGUARDANDO').set('Cookie', cookieAdmin);
    expect(todos.body.notinhas).toHaveLength(2);
  });
});

describe('morador edita ou cancela enquanto aguarda', () => {
  it('edita o próprio gasto pendente', async () => {
    const { notinha } = await enviar(cookieMorador, gasto());
    const res = await request(app)
      .patch(`/notinhas/${notinha.id}`)
      .set('Cookie', cookieMorador)
      .send(gasto({ valor: 12000, participantes: [{ moradorId: outro.id, cotas: 1 }] }));

    expect(res.status).toBe(200);
    expect(res.body.notinha).toMatchObject({
      valor: 12000,
      participantes: [{ moradorId: outro.id, cotas: 1 }],
    });
  });

  it('cancela o próprio gasto pendente', async () => {
    const { notinha } = await enviar(cookieMorador, gasto());
    const res = await request(app).delete(`/notinhas/${notinha.id}`).set('Cookie', cookieMorador);
    expect(res.status).toBe(204);
    expect(await prisma.notinha.findUnique({ where: { id: notinha.id } })).toBeNull();
  });

  it('não mexe no gasto de outra pessoa', async () => {
    const { notinha } = await enviar(cookieOutro, gasto());
    const respostas = await Promise.all([
      request(app).patch(`/notinhas/${notinha.id}`).set('Cookie', cookieMorador).send(gasto()),
      request(app).delete(`/notinhas/${notinha.id}`).set('Cookie', cookieMorador),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([403, 403]);
  });

  it('depois de analisado, o morador não edita nem cancela', async () => {
    const { notinha } = await enviar(cookieMorador, gasto());
    await request(app).post(`/notinhas/${notinha.id}/aprovar`).set('Cookie', cookieAdmin);

    const respostas = await Promise.all([
      request(app).patch(`/notinhas/${notinha.id}`).set('Cookie', cookieMorador).send(gasto()),
      request(app).delete(`/notinhas/${notinha.id}`).set('Cookie', cookieMorador),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([409, 409]);
  });
});

describe('admin analisa o gasto', () => {
  it('aprovar coloca o valor por pessoa no total de cada um, descontando a parte de quem pagou', async () => {
    const { notinha } = await enviar(cookieMorador, gasto());
    const res = await request(app)
      .post(`/notinhas/${notinha.id}/aprovar`)
      .set('Cookie', cookieAdmin);

    expect(res.body.notinha).toMatchObject({
      status: 'APROVADA',
      lancamentos: [{ numero: 1, ano: 2099, mes: 3, valor: 9000 }],
    });

    const marco = await mes(2099, 3);
    expect(de(marco, morador.id)).toMatchObject({ notinhas: 3000, credito: 9000, saldo: -6000 });
    expect(de(marco, outro.id)).toMatchObject({ notinhas: 3000, saldo: 3000 });
    expect(de(marco, admin.id)).toMatchObject({ notinhas: 3000, saldo: 3000 });
    expect(marco.resultado.totais.saldo).toBe(0);
  });

  it('admin pode corrigir antes de aprovar', async () => {
    const { notinha } = await enviar(cookieMorador, gasto());
    await request(app)
      .patch(`/notinhas/${notinha.id}`)
      .set('Cookie', cookieAdmin)
      .send(gasto({ valor: 6000, pagadorId: morador.id }));
    await request(app).post(`/notinhas/${notinha.id}/aprovar`).set('Cookie', cookieAdmin);

    expect(de(await mes(2099, 3), outro.id).notinhas).toBe(2000);
  });

  it('recusar não entra na conta', async () => {
    const { notinha } = await enviar(cookieMorador, gasto());
    const res = await request(app)
      .post(`/notinhas/${notinha.id}/recusar`)
      .set('Cookie', cookieAdmin);

    expect(res.body.notinha.status).toBe('RECUSADA');
    expect((await mes(2099, 3)).resultado.totais.debito).toBe(0);
  });

  it('só gastos aguardando podem ser aprovados ou recusados, e só pelo admin', async () => {
    const { notinha } = await enviar(cookieMorador, gasto());
    const peloMorador = await request(app)
      .post(`/notinhas/${notinha.id}/aprovar`)
      .set('Cookie', cookieMorador);
    expect(peloMorador.status).toBe(403);

    await request(app).post(`/notinhas/${notinha.id}/aprovar`).set('Cookie', cookieAdmin);
    const deNovo = await Promise.all([
      request(app).post(`/notinhas/${notinha.id}/aprovar`).set('Cookie', cookieAdmin),
      request(app).post(`/notinhas/${notinha.id}/recusar`).set('Cookie', cookieAdmin),
    ]);
    expect(deNovo.map((r) => r.status)).toEqual([409, 409]);
  });

  it('gasto de mês já fechado entra no mês seguinte', async () => {
    await request(app)
      .put('/contas/2099/3/fixas/LUZ')
      .set('Cookie', cookieAdmin)
      .send({ valor: 1000, participantes: [{ moradorId: morador.id }] });
    await request(app).post('/contas/2099/3/fechar').set('Cookie', cookieAdmin);

    const { notinha } = await enviar(cookieMorador, gasto());
    const res = await request(app)
      .post(`/notinhas/${notinha.id}/aprovar`)
      .set('Cookie', cookieAdmin);

    expect(res.body.notinha.lancamentos).toEqual([{ numero: 1, ano: 2099, mes: 4, valor: 9000 }]);
    expect(de(await mes(2099, 3), outro.id).notinhas).toBe(0);
    expect(de(await mes(2099, 4), outro.id).notinhas).toBe(3000);
  });

  it('parcelas entram uma por mês, centavo a centavo', async () => {
    const { notinha } = await enviar(
      cookieMorador,
      gasto({ valor: 10000, data: '2099-11-20', parcelas: 3 }),
    );
    const res = await request(app)
      .post(`/notinhas/${notinha.id}/aprovar`)
      .set('Cookie', cookieAdmin);

    expect(res.body.notinha.lancamentos).toEqual([
      { numero: 1, ano: 2099, mes: 11, valor: 3334 },
      { numero: 2, ano: 2099, mes: 12, valor: 3333 },
      { numero: 3, ano: 2100, mes: 1, valor: 3333 },
    ]);
    const janeiro = await mes(2100, 1);
    expect(janeiro.resultado.notinhas[0].descricao).toBe('Carnes do churrasco (3/3)');
    expect(de(janeiro, morador.id).credito).toBe(3333);
  });

  it('convidados ficam como "a receber" com a observação', async () => {
    const { notinha } = await enviar(
      cookieMorador,
      gasto({
        valor: 1000,
        participantes: [
          { moradorId: morador.id, cotas: 2 },
          { moradorId: outro.id, cotas: 1 },
        ],
        convidados: 2,
        observacaoConvidados: 'Primo do morador',
      }),
    );
    await request(app).post(`/notinhas/${notinha.id}/aprovar`).set('Cookie', cookieAdmin);

    const marco = await mes(2099, 3);
    expect(marco.resultado.aReceberConvidados).toBe(400);
    expect(marco.resultado.notinhas[0]).toMatchObject({
      convidados: 400,
      observacaoConvidados: 'Primo do morador',
    });
    expect(de(marco, morador.id).notinhas).toBe(400);
  });
});

describe('admin lança gasto direto', () => {
  it('já entra aprovado, com quem pagou escolhido pelo admin', async () => {
    const { status, notinha } = await enviar(cookieAdmin, gasto({ pagadorId: outro.id }));
    expect(status).toBe(201);
    expect(notinha).toMatchObject({ status: 'APROVADA', pagador: { id: outro.id } });
    expect(de(await mes(2099, 3), outro.id).credito).toBe(9000);
  });

  it('gasto da caixinha sem divisão só sai do saldo da caixinha', async () => {
    await enviar(cookieAdmin, gasto({ pagaPelaCaixinha: true, participantes: [] }));
    const marco = await mes(2099, 3);
    expect(marco.resultado.totais.debito).toBe(0);
    expect(marco.resultado.caixinha.gastos).toBe(9000);
  });

  it('exige quem pagou quando não é a caixinha', async () => {
    const { status } = await enviar(cookieAdmin, gasto());
    expect(status).toBe(400);
  });

  it('editar ou excluir um gasto aprovado recalcula a conta de todos', async () => {
    const { notinha } = await enviar(cookieAdmin, gasto({ pagadorId: morador.id }));

    await request(app)
      .patch(`/notinhas/${notinha.id}`)
      .set('Cookie', cookieAdmin)
      .send(gasto({ pagadorId: morador.id, valor: 3000 }));
    expect(de(await mes(2099, 3), outro.id).notinhas).toBe(1000);

    await request(app).delete(`/notinhas/${notinha.id}`).set('Cookie', cookieAdmin);
    expect((await mes(2099, 3)).resultado.totais.debito).toBe(0);
  });

  it('não altera gasto que já entrou em mês fechado', async () => {
    const { notinha } = await enviar(cookieAdmin, gasto({ pagadorId: morador.id }));
    await request(app).post('/contas/2099/3/fechar').set('Cookie', cookieAdmin);

    const respostas = await Promise.all([
      request(app)
        .patch(`/notinhas/${notinha.id}`)
        .set('Cookie', cookieAdmin)
        .send(gasto({ pagadorId: morador.id })),
      request(app).delete(`/notinhas/${notinha.id}`).set('Cookie', cookieAdmin),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([409, 409]);
  });
});
