import type { ListaTrocasTarefa, PedidoTrocaTarefa, trocaTarefaSchema } from '@casacoliseu/shared';
import type { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { HttpError } from '../../lib/http-error';
import type { Prisma, User } from '../../generated/prisma/client';

const tarefaResumo = { select: { id: true, titulo: true, prazo: true } } as const;
const pessoa = { select: { id: true, nome: true } } as const;

const incluir = {
  solicitante: pessoa,
  destinatario: pessoa,
  tarefaSolicitante: tarefaResumo,
  tarefaDestinatario: tarefaResumo,
} satisfies Prisma.PedidoTrocaTarefaInclude;

type PedidoDoBanco = Prisma.PedidoTrocaTarefaGetPayload<{ include: typeof incluir }>;

const resumo = (t: { id: string; titulo: string; prazo: Date }) => ({
  id: t.id,
  titulo: t.titulo,
  prazo: t.prazo.toISOString().slice(0, 10),
});

function paraPedido(p: PedidoDoBanco): PedidoTrocaTarefa {
  return {
    id: p.id,
    status: p.status,
    solicitante: p.solicitante,
    destinatario: p.destinatario,
    tarefaSolicitante: resumo(p.tarefaSolicitante),
    tarefaDestinatario: resumo(p.tarefaDestinatario),
  };
}

export async function listarTrocas(quem: User): Promise<ListaTrocasTarefa> {
  const pedidos = await prisma.pedidoTrocaTarefa.findMany({
    where: { status: 'PENDENTE', OR: [{ solicitanteId: quem.id }, { destinatarioId: quem.id }] },
    include: incluir,
    orderBy: { createdAt: 'asc' },
  });
  return {
    recebidos: pedidos.filter((p) => p.destinatarioId === quem.id).map(paraPedido),
    enviados: pedidos.filter((p) => p.solicitanteId === quem.id).map(paraPedido),
  };
}

export async function pedirTroca(
  { minhaTarefaId, tarefaDeleId }: z.output<typeof trocaTarefaSchema>,
  quem: User,
): Promise<PedidoTrocaTarefa> {
  const [minha, dele] = await Promise.all([
    prisma.tarefa.findUnique({ where: { id: minhaTarefaId } }),
    prisma.tarefa.findUnique({ where: { id: tarefaDeleId }, include: { responsavel: true } }),
  ]);
  if (!minha || !dele) throw new HttpError(404, 'Tarefa não encontrada.');
  if (minha.responsavelId !== quem.id) {
    throw new HttpError(400, 'Escolha uma tarefa sua para oferecer.');
  }
  if (dele.responsavelId === quem.id) {
    throw new HttpError(400, 'Escolha uma tarefa de outro morador.');
  }
  if (!dele.responsavel.ativo) throw new HttpError(400, 'Esse morador não está ativo.');
  if (minha.status !== 'PENDENTE' || dele.status !== 'PENDENTE') {
    throw new HttpError(400, 'Só dá para trocar tarefas pendentes.');
  }

  const ids = [minha.id, dele.id];
  const repetido = await prisma.pedidoTrocaTarefa.findFirst({
    where: {
      status: 'PENDENTE',
      tarefaSolicitanteId: { in: ids },
      tarefaDestinatarioId: { in: ids },
    },
  });
  if (repetido)
    throw new HttpError(409, 'Já existe um pedido de troca pendente para essas tarefas.');

  const pedido = await prisma.pedidoTrocaTarefa.create({
    data: {
      solicitanteId: quem.id,
      destinatarioId: dele.responsavelId,
      tarefaSolicitanteId: minha.id,
      tarefaDestinatarioId: dele.id,
    },
    include: incluir,
  });
  return paraPedido(pedido);
}

async function buscarPendente(id: string) {
  const pedido = await prisma.pedidoTrocaTarefa.findUnique({ where: { id } });
  if (!pedido) throw new HttpError(404, 'Pedido de troca não encontrado.');
  return pedido;
}

function garantirPendente(status: string) {
  if (status !== 'PENDENTE')
    throw new HttpError(409, 'Este pedido de troca não está mais pendente.');
}

export async function aceitarTroca(id: string, quem: User): Promise<PedidoTrocaTarefa> {
  const pedido = await buscarPendente(id);
  if (pedido.destinatarioId !== quem.id) {
    throw new HttpError(403, 'Só quem recebeu o pedido pode aceitar.');
  }

  await prisma.$transaction(async (tx) => {
    const atual = await tx.pedidoTrocaTarefa.findUniqueOrThrow({ where: { id } });
    garantirPendente(atual.status);
    const [minha, dele] = await Promise.all([
      tx.tarefa.findUniqueOrThrow({ where: { id: atual.tarefaSolicitanteId } }),
      tx.tarefa.findUniqueOrThrow({ where: { id: atual.tarefaDestinatarioId } }),
    ]);
    const valida =
      minha.status === 'PENDENTE' &&
      dele.status === 'PENDENTE' &&
      minha.responsavelId === atual.solicitanteId &&
      dele.responsavelId === atual.destinatarioId;
    if (!valida) throw new HttpError(409, 'As tarefas mudaram e esta troca não faz mais sentido.');

    await tx.tarefa.update({
      where: { id: minha.id },
      data: { responsavelId: atual.destinatarioId },
    });
    await tx.tarefa.update({
      where: { id: dele.id },
      data: { responsavelId: atual.solicitanteId },
    });
    await tx.pedidoTrocaTarefa.update({ where: { id }, data: { status: 'ACEITO' } });
  });

  return paraPedido(
    await prisma.pedidoTrocaTarefa.findUniqueOrThrow({ where: { id }, include: incluir }),
  );
}

export async function encerrarTroca(
  id: string,
  quem: User,
  acao: 'RECUSADO' | 'CANCELADO',
): Promise<PedidoTrocaTarefa> {
  const pedido = await buscarPendente(id);
  const permitido =
    acao === 'RECUSADO' ? pedido.destinatarioId === quem.id : pedido.solicitanteId === quem.id;
  if (!permitido) {
    throw new HttpError(
      403,
      acao === 'RECUSADO'
        ? 'Só quem recebeu o pedido pode recusar.'
        : 'Só quem fez o pedido pode cancelar.',
    );
  }
  garantirPendente(pedido.status);
  const atualizado = await prisma.pedidoTrocaTarefa.update({
    where: { id },
    data: { status: acao },
    include: incluir,
  });
  return paraPedido(atualizado);
}
