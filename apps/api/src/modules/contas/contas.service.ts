import {
  calcularFechamento,
  TIPOS_CONTA_FIXA,
  type ContaFixaDoMes,
  type contaFixaSchema,
  type FechamentoDoMes,
  type TipoContaFixa,
} from '@casacoliseu/shared';
import type { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { HttpError } from '../../lib/http-error';
import { Prisma } from '../../generated/prisma/client';

type DadosContaFixa = z.output<typeof contaFixaSchema>;

const incluirContas = {
  contas: { include: { participantes: true } },
} satisfies Prisma.FechamentoInclude;

type FechamentoCompleto = Prisma.FechamentoGetPayload<{ include: typeof incluirContas }>;

function buscarFechamento(ano: number, mes: number) {
  return prisma.fechamento.findUnique({
    where: { ano_mes: { ano, mes } },
    include: incluirContas,
  });
}

export async function fechamentoAberto(ano: number, mes: number) {
  const existente = await prisma.fechamento.findUnique({ where: { ano_mes: { ano, mes } } });
  if (existente?.status === 'FECHADO') {
    throw new HttpError(409, 'Este mês já foi fechado. Reabra o mês para alterar.');
  }
  return existente ?? prisma.fechamento.create({ data: { ano, mes } });
}

async function moradoresDoMes(fechamento: FechamentoCompleto | null) {
  const referenciados = new Set(
    fechamento?.contas.flatMap((c) => c.participantes.map((p) => p.moradorId)) ?? [],
  );
  return prisma.user.findMany({
    where: { OR: [{ ativo: true }, { id: { in: [...referenciados] } }] },
    select: { id: true, nome: true, ativo: true },
    orderBy: [{ nome: 'asc' }, { id: 'asc' }],
  });
}

function contasDoMes(
  fechamento: FechamentoCompleto | null,
  ativos: { id: string }[],
): ContaFixaDoMes[] {
  return TIPOS_CONTA_FIXA.map((tipo) => {
    const conta = fechamento?.contas.find((c) => c.tipo === tipo);
    if (!conta) {
      return {
        tipo,
        valor: 0,
        lancada: false,
        participantes: ativos.map((m) => ({ moradorId: m.id, valorFixo: null })),
      };
    }
    return {
      tipo,
      valor: conta.valor,
      lancada: true,
      participantes: conta.participantes.map((p) => ({
        moradorId: p.moradorId,
        valorFixo: p.valorFixo,
      })),
    };
  });
}

export async function obterMes(ano: number, mes: number): Promise<FechamentoDoMes> {
  const fechamento = await buscarFechamento(ano, mes);

  if (fechamento?.status === 'FECHADO' && fechamento.resultado) {
    return fechamento.resultado as unknown as FechamentoDoMes;
  }

  const moradores = await moradoresDoMes(fechamento);
  const contasFixas = contasDoMes(
    fechamento,
    moradores.filter((m) => m.ativo),
  );

  const resultado = calcularFechamento({
    moradores: moradores.map((m) => m.id),
    contasFixas: contasFixas.filter((c) => c.lancada),
    notinhas: [],
  });

  return {
    ano,
    mes,
    status: fechamento ? fechamento.status : 'NAO_INICIADO',
    fechadoEm: fechamento?.fechadoEm?.toISOString() ?? null,
    moradores: moradores.map(({ id, nome }) => ({ id, nome })),
    contasFixas,
    resultado,
  };
}

export async function salvarContaFixa(
  ano: number,
  mes: number,
  tipo: TipoContaFixa,
  dados: DadosContaFixa,
) {
  const ids = dados.participantes.map((p) => p.moradorId);
  const encontrados = await prisma.user.count({ where: { id: { in: ids }, ativo: true } });
  if (encontrados !== new Set(ids).size || ids.length !== new Set(ids).size) {
    throw new HttpError(400, 'Escolha apenas moradores ativos, sem repetir.');
  }

  calcularFechamento({
    moradores: ids,
    contasFixas: [{ tipo, valor: dados.valor, participantes: dados.participantes }],
    notinhas: [],
  });

  const fechamento = await fechamentoAberto(ano, mes);

  await prisma.$transaction(async (tx) => {
    const conta = await tx.contaFixa.upsert({
      where: { fechamentoId_tipo: { fechamentoId: fechamento.id, tipo } },
      create: { fechamentoId: fechamento.id, tipo, valor: dados.valor },
      update: { valor: dados.valor },
    });
    await tx.participacaoConta.deleteMany({ where: { contaId: conta.id } });
    await tx.participacaoConta.createMany({
      data: dados.participantes.map((p) => ({
        contaId: conta.id,
        moradorId: p.moradorId,
        valorFixo: p.valorFixo ?? null,
      })),
    });
  });

  return obterMes(ano, mes);
}

export async function fecharMes(ano: number, mes: number) {
  const fechamento = await prisma.fechamento.findUnique({ where: { ano_mes: { ano, mes } } });
  if (!fechamento) throw new HttpError(404, 'Este mês ainda não tem contas lançadas.');
  if (fechamento.status === 'FECHADO') throw new HttpError(409, 'Este mês já está fechado.');

  const fechadoEm = new Date();
  const foto = {
    ...(await obterMes(ano, mes)),
    status: 'FECHADO',
    fechadoEm: fechadoEm.toISOString(),
  };
  await prisma.fechamento.update({
    where: { id: fechamento.id },
    data: { status: 'FECHADO', fechadoEm, resultado: foto as unknown as Prisma.InputJsonValue },
  });
  return obterMes(ano, mes);
}

export async function reabrirMes(ano: number, mes: number) {
  const fechamento = await prisma.fechamento.findUnique({ where: { ano_mes: { ano, mes } } });
  if (!fechamento || fechamento.status !== 'FECHADO') {
    throw new HttpError(409, 'Este mês não está fechado.');
  }
  await prisma.fechamento.update({
    where: { id: fechamento.id },
    data: { status: 'ABERTO', fechadoEm: null, resultado: Prisma.DbNull },
  });
  return obterMes(ano, mes);
}
