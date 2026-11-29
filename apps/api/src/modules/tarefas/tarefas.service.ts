import { hojeIso, semanaDe, type SemanaTarefas, type Tarefa } from '@casacoliseu/shared';
import { prisma } from '../../lib/prisma';
import { HttpError } from '../../lib/http-error';
import type { Prisma, User } from '../../generated/prisma/client';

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

async function buscarTarefa(id: string) {
  const tarefa = await prisma.tarefa.findUnique({ where: { id } });
  if (!tarefa) throw new HttpError(404, 'Tarefa não encontrada.');
  return tarefa;
}

export async function marcarTarefa(id: string, feita: boolean, quem: User): Promise<Tarefa> {
  const tarefa = await buscarTarefa(id);
  const ehAdmin = quem.perfil === 'ADMIN';

  if (!ehAdmin && tarefa.responsavelId !== quem.id) {
    throw new HttpError(403, 'Você só pode concluir as suas próprias tarefas.');
  }
  if (!ehAdmin && !feita) {
    throw new HttpError(403, 'Só o administrador pode desfazer uma tarefa concluída.');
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
