import {
  calcularFechamento,
  TIPOS_CONTA_FIXA,
  type ContaFixaDoMes,
  type contaFixaSchema,
  type FechamentoDoMes,
  type NotinhaEntrada,
  type Pix,
  type pixSchema,
  type TipoContaFixa,
} from '@casacoliseu/shared';
import type { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { HttpError } from '../../lib/http-error';
import { Prisma } from '../../generated/prisma/client';

type DadosContaFixa = z.output<typeof contaFixaSchema>;

const incluirContas = {
  contas: { include: { participantes: true } },
  parcelas: {
    where: { notinha: { status: 'APROVADA' } },
    include: { notinha: { include: { participantes: true } } },
    orderBy: [{ notinha: { data: 'asc' } }, { notinha: { createdAt: 'asc' } }],
  },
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
  const referenciados = new Set([
    ...(fechamento?.contas.flatMap((c) => c.participantes.map((p) => p.moradorId)) ?? []),
    ...(fechamento?.parcelas.flatMap(({ notinha }) => [
      ...notinha.participantes.map((p) => p.moradorId),
      ...(notinha.pagadorId ? [notinha.pagadorId] : []),
    ]) ?? []),
  ]);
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

function notinhasDoMes(fechamento: FechamentoCompleto | null): NotinhaEntrada[] {
  return (fechamento?.parcelas ?? []).map(({ id, numero, valor, notinha }) => ({
    id,
    descricao:
      notinha.parcelas > 1
        ? `${notinha.descricao} (${numero}/${notinha.parcelas})`
        : notinha.descricao,
    valor,
    pagador: notinha.pagadorId
      ? { tipo: 'MORADOR', moradorId: notinha.pagadorId }
      : { tipo: 'CAIXINHA' },
    participantes: notinha.participantes.map((p) => ({ moradorId: p.moradorId, cotas: p.cotas })),
    convidados: notinha.convidados,
    observacaoConvidados: notinha.observacaoConvidados,
  }));
}

type BaseDoMes = Omit<FechamentoDoMes, 'acertados' | 'pix'>;

export async function obterPix(): Promise<Pix | null> {
  const pix = await prisma.configuracaoPix.findUnique({ where: { id: 'unica' } });
  return pix ? { nomeRecebedor: pix.nomeRecebedor, chavePix: pix.chavePix } : null;
}

export async function obterMes(ano: number, mes: number): Promise<FechamentoDoMes> {
  const [base, acertos, pix] = await Promise.all([
    calcularMes(ano, mes),
    prisma.acertoMes.findMany({
      where: { fechamento: { ano, mes } },
      select: { moradorId: true },
    }),
    obterPix(),
  ]);
  return { ...base, acertados: acertos.map((a) => a.moradorId), pix };
}

async function calcularMes(ano: number, mes: number): Promise<BaseDoMes> {
  const fechamento = await buscarFechamento(ano, mes);

  if (fechamento?.status === 'FECHADO' && fechamento.resultado) {
    return fechamento.resultado as unknown as BaseDoMes;
  }

  const moradores = await moradoresDoMes(fechamento);
  const contasFixas = contasDoMes(
    fechamento,
    moradores.filter((m) => m.ativo),
  );

  const resultado = calcularFechamento({
    moradores: moradores.map((m) => m.id),
    contasFixas: contasFixas.filter((c) => c.lancada),
    notinhas: notinhasDoMes(fechamento),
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
    ...(await calcularMes(ano, mes)),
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

export async function salvarPix(dados: z.output<typeof pixSchema>): Promise<Pix> {
  await prisma.configuracaoPix.upsert({
    where: { id: 'unica' },
    create: { id: 'unica', ...dados },
    update: dados,
  });
  return (await obterPix())!;
}

export async function marcarAcerto(ano: number, mes: number, moradorId: string, acertado: boolean) {
  const fechamento = await prisma.fechamento.findUnique({ where: { ano_mes: { ano, mes } } });
  if (!fechamento) throw new HttpError(404, 'Este mês ainda não tem contas lançadas.');
  const morador = await prisma.user.findUnique({ where: { id: moradorId } });
  if (!morador) throw new HttpError(404, 'Morador não encontrado.');

  if (acertado) {
    await prisma.acertoMes.upsert({
      where: { fechamentoId_moradorId: { fechamentoId: fechamento.id, moradorId } },
      create: { fechamentoId: fechamento.id, moradorId },
      update: {},
    });
  } else {
    await prisma.acertoMes.deleteMany({ where: { fechamentoId: fechamento.id, moradorId } });
  }
  return obterMes(ano, mes);
}
