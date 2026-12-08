import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeSaoPaulo, semanaDe, somarDias } from '@casacoliseu/shared';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { COOKIE_SESSAO } from '../src/lib/sessao';
import { SENHA_TESTE, criarUsuario, limparUsuarios } from './helpers';

const app = createApp();
const { inicio, fim } = semanaDe(hojeSaoPaulo());

async function cookieDe(usuario: string) {
  const res = await request(app).post('/auth/login').send({ login: usuario, senha: SENHA_TESTE });
  const valor = res.headers['set-cookie'] as string[] | string | undefined;
  const cookies = Array.isArray(valor) ? valor : valor ? [valor] : [];
  const sessao = cookies.find((c) => c.startsWith(`${COOKIE_SESSAO}=`));
  if (!sessao) throw new Error(`Login falhou para ${usuario}: ${res.status}`);
  return sessao.split(';')[0];
}

function criarTarefaNoBanco(responsavelId: string, prazo = inicio, titulo = 'Tarefa de teste') {
  return prisma.tarefa.create({
    data: { titulo, responsavelId, prazo: new Date(`${prazo}T00:00:00Z`) },
  });
}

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
    cookieDe(admin.usuario),
    cookieDe(morador.usuario),
  ]);
});

afterEach(limparUsuarios);
afterAll(() => prisma.$disconnect());

describe('GET /tarefas', () => {
  it('exige login', async () => {
    expect((await request(app).get('/tarefas')).status).toBe(401);
  });

  it('devolve só as tarefas da semana pedida, com o responsável', async () => {
    const naSemana = await criarTarefaNoBanco(morador.id, fim);
    const semanaQueVem = await criarTarefaNoBanco(morador.id, somarDias(fim, 1));

    const res = await request(app).get('/tarefas').set('Cookie', cookieMorador);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ inicio, fim });
    const ids = res.body.tarefas.map((t: { id: string }) => t.id);
    expect(ids).toContain(naSemana.id);
    expect(ids).not.toContain(semanaQueVem.id);
    const tarefa = res.body.tarefas.find((t: { id: string }) => t.id === naSemana.id);
    expect(tarefa).toMatchObject({
      prazo: fim,
      status: 'PENDENTE',
      responsavel: { id: morador.id, nome: morador.nome },
    });
  });

  it('aceita ?semana= com qualquer dia da semana e normaliza para segunda', async () => {
    const proxima = somarDias(inicio, 7);
    const tarefa = await criarTarefaNoBanco(morador.id, somarDias(proxima, 3));

    const res = await request(app)
      .get(`/tarefas?semana=${somarDias(proxima, 5)}`)
      .set('Cookie', cookieMorador);

    expect(res.body.inicio).toBe(proxima);
    expect(res.body.tarefas.map((t: { id: string }) => t.id)).toContain(tarefa.id);
  });

  it('esconde tarefas de moradores inativos', async () => {
    const inativo = await criarUsuario({ ativo: false });
    const tarefa = await criarTarefaNoBanco(inativo.id);

    const res = await request(app).get('/tarefas').set('Cookie', cookieMorador);
    expect(res.body.tarefas.map((t: { id: string }) => t.id)).not.toContain(tarefa.id);
  });

  it('recusa data inválida', async () => {
    const res = await request(app).get('/tarefas?semana=2026-02-30').set('Cookie', cookieMorador);
    expect(res.status).toBe(400);
  });
});

describe('PATCH /tarefas/:id/status', () => {
  it('morador conclui a própria tarefa', async () => {
    const tarefa = await criarTarefaNoBanco(morador.id);
    const res = await request(app)
      .patch(`/tarefas/${tarefa.id}/status`)
      .set('Cookie', cookieMorador)
      .send({ feita: true });

    expect(res.status).toBe(200);
    expect(res.body.tarefa.status).toBe('FEITA');
    expect(res.body.tarefa.concluidaEm).not.toBeNull();
  });

  it('morador não conclui tarefa de outra pessoa', async () => {
    const tarefa = await criarTarefaNoBanco(outro.id);
    const res = await request(app)
      .patch(`/tarefas/${tarefa.id}/status`)
      .set('Cookie', cookieMorador)
      .send({ feita: true });

    expect(res.status).toBe(403);
    const noBanco = await prisma.tarefa.findUniqueOrThrow({ where: { id: tarefa.id } });
    expect(noBanco.status).toBe('PENDENTE');
  });

  function concluirNoBanco(id: string) {
    return prisma.tarefa.update({
      where: { id },
      data: { status: 'FEITA', concluidaEm: new Date() },
    });
  }

  function desfazer(id: string, cookie: string) {
    return request(app).patch(`/tarefas/${id}/status`).set('Cookie', cookie).send({ feita: false });
  }

  it('morador desfaz a própria tarefa até o fim da semana do prazo', async () => {
    const tarefa = await criarTarefaNoBanco(morador.id);
    await concluirNoBanco(tarefa.id);

    const res = await desfazer(tarefa.id, cookieMorador);

    expect(res.status).toBe(200);
    expect(res.body.tarefa).toMatchObject({ status: 'PENDENTE', concluidaEm: null });
  });

  it('morador não desfaz a própria tarefa depois que a semana acabou', async () => {
    const tarefa = await criarTarefaNoBanco(morador.id, somarDias(inicio, -1));
    await concluirNoBanco(tarefa.id);

    const res = await desfazer(tarefa.id, cookieMorador);

    expect(res.status).toBe(403);
    const noBanco = await prisma.tarefa.findUniqueOrThrow({ where: { id: tarefa.id } });
    expect(noBanco.status).toBe('FEITA');
  });

  it('morador não desfaz tarefa de outra pessoa', async () => {
    const tarefa = await criarTarefaNoBanco(outro.id);
    await concluirNoBanco(tarefa.id);

    const res = await desfazer(tarefa.id, cookieMorador);

    expect(res.status).toBe(403);
    const noBanco = await prisma.tarefa.findUniqueOrThrow({ where: { id: tarefa.id } });
    expect(noBanco.status).toBe('FEITA');
  });

  it('admin desfaz mesmo depois que a semana acabou', async () => {
    const tarefa = await criarTarefaNoBanco(outro.id, somarDias(inicio, -1));
    await concluirNoBanco(tarefa.id);

    const res = await desfazer(tarefa.id, cookieAdmin);

    expect(res.status).toBe(200);
    expect(res.body.tarefa.status).toBe('PENDENTE');
  });

  it('admin conclui e desfaz tarefa de qualquer um', async () => {
    const tarefa = await criarTarefaNoBanco(outro.id);

    const feita = await request(app)
      .patch(`/tarefas/${tarefa.id}/status`)
      .set('Cookie', cookieAdmin)
      .send({ feita: true });
    expect(feita.body.tarefa.status).toBe('FEITA');

    const desfeita = await request(app)
      .patch(`/tarefas/${tarefa.id}/status`)
      .set('Cookie', cookieAdmin)
      .send({ feita: false });
    expect(desfeita.body.tarefa).toMatchObject({ status: 'PENDENTE', concluidaEm: null });
  });

  it('responde 404 para tarefa inexistente', async () => {
    const res = await request(app)
      .patch('/tarefas/nao-existe/status')
      .set('Cookie', cookieAdmin)
      .send({ feita: true });
    expect(res.status).toBe(404);
  });
});

describe('criar, editar e excluir (admin)', () => {
  it('admin cria tarefa para um morador', async () => {
    const res = await request(app)
      .post('/tarefas')
      .set('Cookie', cookieAdmin)
      .send({ titulo: '  Limpar a cozinha ', responsavelId: morador.id, prazo: fim });

    expect(res.status).toBe(201);
    expect(res.body.tarefa).toMatchObject({
      titulo: 'Limpar a cozinha',
      prazo: fim,
      status: 'PENDENTE',
      responsavel: { id: morador.id },
    });
  });

  it('valida título, responsável e prazo', async () => {
    const res = await request(app)
      .post('/tarefas')
      .set('Cookie', cookieAdmin)
      .send({ titulo: 'x', responsavelId: '', prazo: '03/11/2026' });

    expect(res.status).toBe(400);
    const campos = res.body.campos.map((c: { campo: string }) => c.campo);
    expect(campos).toEqual(expect.arrayContaining(['titulo', 'responsavelId', 'prazo']));
  });

  it('recusa responsável inativo', async () => {
    const inativo = await criarUsuario({ ativo: false });
    const res = await request(app)
      .post('/tarefas')
      .set('Cookie', cookieAdmin)
      .send({ titulo: 'Varrer a sala', responsavelId: inativo.id, prazo: fim });
    expect(res.status).toBe(400);
  });

  it('admin edita e exclui', async () => {
    const tarefa = await criarTarefaNoBanco(morador.id);

    const editada = await request(app)
      .patch(`/tarefas/${tarefa.id}`)
      .set('Cookie', cookieAdmin)
      .send({ titulo: 'Lavar o banheiro', responsavelId: outro.id, prazo: fim });
    expect(editada.body.tarefa).toMatchObject({
      titulo: 'Lavar o banheiro',
      prazo: fim,
      responsavel: { id: outro.id },
    });

    const excluida = await request(app).delete(`/tarefas/${tarefa.id}`).set('Cookie', cookieAdmin);
    expect(excluida.status).toBe(204);
    expect(await prisma.tarefa.findUnique({ where: { id: tarefa.id } })).toBeNull();
  });

  it('morador comum não cria, edita nem exclui', async () => {
    const tarefa = await criarTarefaNoBanco(morador.id);
    const dados = { titulo: 'Tentativa', responsavelId: morador.id, prazo: fim };

    const respostas = await Promise.all([
      request(app).post('/tarefas').set('Cookie', cookieMorador).send(dados),
      request(app).patch(`/tarefas/${tarefa.id}`).set('Cookie', cookieMorador).send(dados),
      request(app).delete(`/tarefas/${tarefa.id}`).set('Cookie', cookieMorador),
    ]);

    expect(respostas.map((r) => r.status)).toEqual([403, 403, 403]);
    const noBanco = await prisma.tarefa.findUniqueOrThrow({ where: { id: tarefa.id } });
    expect(noBanco.titulo).toBe('Tarefa de teste');
  });
});
