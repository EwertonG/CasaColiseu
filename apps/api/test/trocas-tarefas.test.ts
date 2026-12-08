import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeSaoPaulo, somarDias } from '@casacoliseu/shared';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { criarUsuario, entrar, limparUsuarios } from './helpers';

const app = createApp();
const amanha = somarDias(hojeSaoPaulo(), 1);

type Usuario = Awaited<ReturnType<typeof criarUsuario>>;
let a: Usuario;
let b: Usuario;
let c: Usuario;
let cookieA: string;
let cookieB: string;
let cookieC: string;

function tarefaDe(responsavelId: string, titulo: string) {
  return prisma.tarefa.create({
    data: { titulo, responsavelId, prazo: new Date(`${amanha}T00:00:00Z`) },
  });
}

beforeEach(async () => {
  [a, b, c] = await Promise.all([criarUsuario(), criarUsuario(), criarUsuario()]);
  [cookieA, cookieB, cookieC] = await Promise.all([
    entrar(app, a.usuario),
    entrar(app, b.usuario),
    entrar(app, c.usuario),
  ]);
});

afterEach(limparUsuarios);
afterAll(() => prisma.$disconnect());

function pedir(cookie: string, minhaTarefaId: string, tarefaDeleId: string) {
  return request(app)
    .post('/tarefas/trocas')
    .set('Cookie', cookie)
    .send({ minhaTarefaId, tarefaDeleId });
}

function acao(cookie: string, id: string, nome: 'aceitar' | 'recusar' | 'cancelar') {
  return request(app).post(`/tarefas/trocas/${id}/${nome}`).set('Cookie', cookie);
}

async function responsavel(id: string) {
  return (await prisma.tarefa.findUniqueOrThrow({ where: { id } })).responsavelId;
}

describe('pedido de troca de tarefa', () => {
  it('exige login', async () => {
    expect((await request(app).get('/tarefas/trocas')).status).toBe(401);
  });

  it('quando o outro aceita, as tarefas trocam de responsável', async () => {
    const [cozinha, sala] = await Promise.all([tarefaDe(a.id, 'Cozinha'), tarefaDe(b.id, 'Sala')]);
    const pedido = await pedir(cookieA, cozinha.id, sala.id);
    expect(pedido.status).toBe(201);
    expect(pedido.body.pedido).toMatchObject({
      status: 'PENDENTE',
      solicitante: { id: a.id },
      destinatario: { id: b.id },
      tarefaSolicitante: { id: cozinha.id, titulo: 'Cozinha' },
      tarefaDestinatario: { id: sala.id, titulo: 'Sala' },
    });

    const aceito = await acao(cookieB, pedido.body.pedido.id, 'aceitar');
    expect(aceito.status).toBe(200);
    expect(aceito.body.pedido.status).toBe('ACEITO');
    expect(await responsavel(cozinha.id)).toBe(b.id);
    expect(await responsavel(sala.id)).toBe(a.id);
  });

  it('recusar ou cancelar não muda as tarefas', async () => {
    const [cozinha, sala] = await Promise.all([tarefaDe(a.id, 'Cozinha'), tarefaDe(b.id, 'Sala')]);
    const p1 = await pedir(cookieA, cozinha.id, sala.id);
    expect((await acao(cookieB, p1.body.pedido.id, 'recusar')).body.pedido.status).toBe('RECUSADO');
    const p2 = await pedir(cookieA, cozinha.id, sala.id);
    expect((await acao(cookieA, p2.body.pedido.id, 'cancelar')).body.pedido.status).toBe(
      'CANCELADO',
    );
    expect(await responsavel(cozinha.id)).toBe(a.id);
    expect(await responsavel(sala.id)).toBe(b.id);
  });

  it('só quem recebeu aceita ou recusa, e só quem pediu cancela', async () => {
    const [cozinha, sala] = await Promise.all([tarefaDe(a.id, 'Cozinha'), tarefaDe(b.id, 'Sala')]);
    const { id } = (await pedir(cookieA, cozinha.id, sala.id)).body.pedido;
    const respostas = await Promise.all([
      acao(cookieA, id, 'aceitar'),
      acao(cookieC, id, 'recusar'),
      acao(cookieB, id, 'cancelar'),
      acao(cookieC, id, 'cancelar'),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([403, 403, 403, 403]);
  });

  it('valida as tarefas envolvidas', async () => {
    const [minha, outraMinha, dele, doTerceiro] = await Promise.all([
      tarefaDe(a.id, 'Cozinha'),
      tarefaDe(a.id, 'Quintal'),
      tarefaDe(b.id, 'Sala'),
      tarefaDe(c.id, 'Banheiro'),
    ]);
    const feita = await tarefaDe(b.id, 'Varanda');
    await prisma.tarefa.update({ where: { id: feita.id }, data: { status: 'FEITA' } });

    const respostas = await Promise.all([
      pedir(cookieA, dele.id, doTerceiro.id),
      pedir(cookieA, minha.id, outraMinha.id),
      pedir(cookieA, minha.id, feita.id),
      pedir(cookieA, minha.id, 'nao-existe'),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([400, 400, 400, 404]);
  });

  it('não aceita pedido repetido para as mesmas tarefas', async () => {
    const [cozinha, sala] = await Promise.all([tarefaDe(a.id, 'Cozinha'), tarefaDe(b.id, 'Sala')]);
    expect((await pedir(cookieA, cozinha.id, sala.id)).status).toBe(201);
    expect((await pedir(cookieA, cozinha.id, sala.id)).status).toBe(409);
    expect((await pedir(cookieB, sala.id, cozinha.id)).status).toBe(409);
  });

  it('não troca se uma das tarefas foi concluída antes do aceite', async () => {
    const [cozinha, sala] = await Promise.all([tarefaDe(a.id, 'Cozinha'), tarefaDe(b.id, 'Sala')]);
    const { id } = (await pedir(cookieA, cozinha.id, sala.id)).body.pedido;
    await prisma.tarefa.update({ where: { id: sala.id }, data: { status: 'FEITA' } });

    expect((await acao(cookieB, id, 'aceitar')).status).toBe(409);
    expect(await responsavel(cozinha.id)).toBe(a.id);
  });

  it('lista os pedidos pendentes recebidos e enviados', async () => {
    const [cozinha, sala] = await Promise.all([tarefaDe(a.id, 'Cozinha'), tarefaDe(b.id, 'Sala')]);
    await pedir(cookieA, cozinha.id, sala.id);

    const deA = await request(app).get('/tarefas/trocas').set('Cookie', cookieA);
    const deB = await request(app).get('/tarefas/trocas').set('Cookie', cookieB);
    expect(deA.body.enviados).toHaveLength(1);
    expect(deA.body.recebidos).toHaveLength(0);
    expect(deB.body.recebidos).toHaveLength(1);
  });
});
