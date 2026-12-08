import {
  hojeSaoPaulo,
  podeDesfazerTarefa,
  semanaDe,
  type SemanaTarefas,
  type Tarefa,
  type tarefaSchema,
} from '@casacoliseu/shared';
import type { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { HttpError } from '../../lib/http-error';
import type { Prisma, User } from '../../generated/prisma/client';
import { garantirSemanaGerada } from './rodizio.service';

const incluirResponsavel = {
  responsavel: { select: { id: true, nome: true } },
} satisfies Prisma.TarefaInclude;

type TarefaDoBanco = Prisma.TarefaGetPayload<{ include: typeof incluirResponsavel }>;

export function paraDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}

function paraIso(data: Date) {
  return data.toISOString().slice(0, 10);
}

export function paraTarefa(tarefa: TarefaDoBanco): Tarefa {
  return {
    id: tarefa.id,
    titulo: tarefa.titulo,
    prazo: paraIso(tarefa.prazo),
    status: tarefa.status,
    concluidaEm: tarefa.concluidaEm?.toISOString() ?? null,
    rodizio: tarefa.rodizio,
    responsavel: tarefa.responsavel,
  };
}

export async function listarSemana(dia = hojeSaoPaulo()): Promise<SemanaTarefas> {
  const { inicio, fim } = semanaDe(dia);
  await garantirSemanaGerada(inicio);
  const tarefas = await prisma.tarefa.findMany({
    where: {
      prazo: { gte: paraDate(inicio), lte: paraDate(fim) },
      responsavel: { ativo: true },
    },
    include: incluirResponsavel,
    orderBy: [{ prazo: 'asc' }, { titulo: 'asc' }],
  });
  return { inicio, fim, tarefas: tarefas.map(paraTarefa) };
}

async function buscarTarefa(id: string) {
  const tarefa = await prisma.tarefa.findUnique({ where: { id } });
  if (!tarefa) throw new HttpError(404, 'Tarefa não encontrada.');
  return tarefa;
}

export async function marcarTarefa(id: string, feita: boolean, quem: User): Promise<Tarefa> {
  const tarefa = await buscarTarefa(id);
  const ehAdmin = quem.perfil === 'ADMIN';

  if (!ehAdmin && tarefa.responsavelId !== quem.id) {
    throw new HttpError(403, 'Você só pode alterar as suas próprias tarefas.');
  }
  if (!ehAdmin && !feita && !podeDesfazerTarefa(paraIso(tarefa.prazo))) {
    throw new HttpError(
      403,
      'A semana desta tarefa já acabou. Peça ao administrador para desfazer.',
    );
  }

  const atualizada = await prisma.tarefa.update({
    where: { id },
    data: feita
      ? { status: 'FEITA', concluidaEm: tarefa.concluidaEm ?? new Date() }
      : { status: 'PENDENTE', concluidaEm: null },
    include: incluirResponsavel,
  });
  return paraTarefa(atualizada);
}

type DadosTarefa = z.output<typeof tarefaSchema>;

async function garantirResponsavelAtivo(responsavelId: string) {
  const responsavel = await prisma.user.findUnique({ where: { id: responsavelId } });
  if (!responsavel || !responsavel.ativo) {
    throw new HttpError(400, 'Escolha um morador ativo como responsável.');
  }
}

export async function criarTarefa({ prazo, ...dados }: DadosTarefa): Promise<Tarefa> {
  await garantirResponsavelAtivo(dados.responsavelId);
  const tarefa = await prisma.tarefa.create({
    data: { ...dados, prazo: paraDate(prazo) },
    include: incluirResponsavel,
  });
  return paraTarefa(tarefa);
}

export async function editarTarefa(id: string, { prazo, ...dados }: DadosTarefa): Promise<Tarefa> {
  await buscarTarefa(id);
  await garantirResponsavelAtivo(dados.responsavelId);
  const tarefa = await prisma.tarefa.update({
    where: { id },
    data: { ...dados, prazo: paraDate(prazo) },
    include: incluirResponsavel,
  });
  return paraTarefa(tarefa);
}

export async function excluirTarefa(id: string) {
  await buscarTarefa(id);
  await prisma.tarefa.delete({ where: { id } });
}
