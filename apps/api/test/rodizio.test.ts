import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hojeSaoPaulo, segundaDaSemana, somarDias, type Tarefa } from '@casacoliseu/shared';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { criarUsuario, entrar, limparRodizio, limparUsuarios } from './helpers';

const app = createApp();
const estaSemana = segundaDaSemana(hojeSaoPaulo());
const proxima = somarDias(estaSemana, 7);

type Usuario = Awaited<ReturnType<typeof criarUsuario>>;
let admin: Usuario;
let a: Usuario;
let b: Usuario;
let cookieAdmin: string;
let cookieA: string;

beforeEach(async () => {
  [admin, a, b] = await Promise.all([
    criarUsuario({ perfil: 'ADMIN' }),
    criarUsuario({ nome: 'Morador A' }),
    criarUsuario({ nome: 'Morador B' }),
  ]);
  [cookieAdmin, cookieA] = await Promise.all([entrar(app, admin.usuario), entrar(app, a.usuario)]);
});

afterEach(async () => {
  await limparRodizio();
  await limparUsuarios();
});
afterAll(() => prisma.$disconnect());

function salvar(corpo: object, cookie = cookieAdmin) {
  return request(app).put('/tarefas/rodizio').set('Cookie', cookie).send(corpo);
}

async function semana(segunda: string): Promise<Tarefa[]> {
  const res = await request(app).get(`/tarefas?semana=${segunda}`).set('Cookie', cookieA);
  return res.body.tarefas.filter((t: Tarefa) => t.rodizio);
}

const configBase = () => ({
  tarefas: [
    { titulo: 'Banheiro', diasSemana: [3] },
    { titulo: 'Lixo', diasSemana: [1, 4] },
  ],
  ordem: [a.id, b.id],
});

describe('configuração do rodízio', () => {
  it('admin salva e todos consultam; vale a partir da próxima segunda', async () => {
    expect((await salvar(configBase())).status).toBe(200);

    const res = await request(app).get('/tarefas/rodizio').set('Cookie', cookieA);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      tarefas: [
        { titulo: 'Banheiro', diasSemana: [3] },
        { titulo: 'Lixo', diasSemana: [1, 4] },
      ],
      ordem: [
        { id: a.id, nome: 'Morador A' },
        { id: b.id, nome: 'Morador B' },
      ],
      valeAPartirDe: proxima,
    });
  });

  it('morador comum não altera o rodízio', async () => {
    expect((await salvar(configBase(), cookieA)).status).toBe(403);
  });

  it('valida dias, títulos e moradores da ordem', async () => {
    const inativo = await criarUsuario({ ativo: false });
    const respostas = await Promise.all([
      salvar({ tarefas: [{ titulo: 'Sala', diasSemana: [] }], ordem: [a.id] }),
      salvar({ tarefas: [{ titulo: 'x', diasSemana: [1] }], ordem: [a.id] }),
      salvar({ tarefas: [{ titulo: 'Sala', diasSemana: [8] }], ordem: [a.id] }),
      salvar({ tarefas: [{ titulo: 'Sala', diasSemana: [1] }], ordem: [inativo.id] }),
      salvar({ tarefas: [{ titulo: 'Sala', diasSemana: [1] }], ordem: [a.id, a.id] }),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([400, 400, 400, 400, 400]);
  });
});

describe('geração semanal', () => {
  it('não mexe na semana atual', async () => {
    await salvar(configBase());
    expect(await semana(estaSemana)).toEqual([]);
  });

  it('gera tarefas comuns marcadas como rodízio, uma por dia marcado', async () => {
    await salvar(configBase());
    const tarefas = await semana(proxima);

    expect(tarefas.map((t) => [t.titulo, t.prazo, t.responsavel.id, t.status])).toEqual([
      ['Lixo', proxima, b.id, 'PENDENTE'],
      ['Banheiro', somarDias(proxima, 2), a.id, 'PENDENTE'],
      ['Lixo', somarDias(proxima, 3), b.id, 'PENDENTE'],
    ]);
  });

  it('na semana seguinte todos andam uma casa', async () => {
    await salvar(configBase());
    const tarefas = await semana(somarDias(proxima, 7));
    const banheiro = tarefas.find((t) => t.titulo === 'Banheiro');
    expect(banheiro?.responsavel.id).toBe(b.id);
  });

  it('consultar a mesma semana de novo não duplica', async () => {
    await salvar(configBase());
    await semana(proxima);
    expect(await semana(proxima)).toHaveLength(3);
  });

  it('nova configuração refaz as semanas futuras já geradas', async () => {
    await salvar(configBase());
    await semana(proxima);
    await salvar({ tarefas: [{ titulo: 'Quintal', diasSemana: [6] }], ordem: [b.id] });

    const tarefas = await semana(proxima);
    expect(tarefas.map((t) => [t.titulo, t.responsavel.id])).toEqual([['Quintal', b.id]]);
  });

  it('pula morador desativado depois de entrar na ordem', async () => {
    await salvar(configBase());
    await prisma.user.update({ where: { id: a.id }, data: { ativo: false } });

    const tarefas = await prisma.tarefa.findMany({ where: { rodizio: true } });
    expect(tarefas).toHaveLength(0);
    await request(app).get(`/tarefas?semana=${proxima}`).set('Cookie', cookieAdmin);
    const geradas = await prisma.tarefa.findMany({ where: { rodizio: true } });
    expect(new Set(geradas.map((t) => t.responsavelId))).toEqual(new Set([b.id]));
  });
});
