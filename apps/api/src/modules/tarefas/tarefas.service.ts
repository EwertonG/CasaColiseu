import { hojeIso, semanaDe, type SemanaTarefas, type Tarefa } from '@casacoliseu/shared';
import { prisma } from '../../lib/prisma';
import type { Prisma } from '../../generated/prisma/client';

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
    responsavel: tarefa.responsavel,
  };
}

export async function listarSemana(dia = hojeIso()): Promise<SemanaTarefas> {
  const { inicio, fim } = semanaDe(dia);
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
