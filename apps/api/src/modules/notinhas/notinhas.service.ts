import type { Notinha, notinhaSchema, StatusNotinha } from '@casacoliseu/shared';
import type { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { HttpError } from '../../lib/http-error';
import type { Prisma, User } from '../../generated/prisma/client';

export type DadosNotinha = z.output<typeof notinhaSchema>;

export const incluirNotinha = {
  pagador: { select: { id: true, nome: true } },
  enviadaPor: { select: { id: true, nome: true } },
  participantes: { include: { morador: { select: { nome: true } } } },
  lancamentos: { include: { fechamento: { select: { ano: true, mes: true } } } },
} satisfies Prisma.NotinhaInclude;

export type NotinhaDoBanco = Prisma.NotinhaGetPayload<{ include: typeof incluirNotinha }>;

export function paraNotinha(n: NotinhaDoBanco): Notinha {
  return {
    id: n.id,
    descricao: n.descricao,
    valor: n.valor,
    data: n.data.toISOString().slice(0, 10),
    pagaPelaCaixinha: n.pagaPelaCaixinha,
    pagador: n.pagador,
    enviadaPor: n.enviadaPor,
    participantes: n.participantes.map((p) => ({
      moradorId: p.moradorId,
      nome: p.morador.nome,
      cotas: p.cotas,
    })),
    convidados: n.convidados,
    observacaoConvidados: n.observacaoConvidados,
    parcelas: n.parcelas,
    status: n.status,
    criadaEm: n.createdAt.toISOString(),
    lancamentos: n.lancamentos
      .map((l) => ({
        numero: l.numero,
        ano: l.fechamento.ano,
        mes: l.fechamento.mes,
        valor: l.valor,
      }))
      .sort((a, b) => a.numero - b.numero),
  };
}

export async function buscarNotinha(id: string) {
  const notinha = await prisma.notinha.findUnique({ where: { id }, include: incluirNotinha });
  if (!notinha) throw new HttpError(404, 'Gasto não encontrado.');
  return notinha;
}

export async function garantirMoradoresAtivos(ids: string[]) {
  const unicos = new Set(ids);
  if (unicos.size !== ids.length) {
    throw new HttpError(400, 'O mesmo morador aparece duas vezes na divisão.');
  }
  const ativos = await prisma.user.count({ where: { id: { in: [...unicos] }, ativo: true } });
  if (ativos !== unicos.size) {
    throw new HttpError(400, 'Escolha apenas moradores ativos.');
  }
}

export function dadosParaBanco(dados: DadosNotinha) {
  return {
    descricao: dados.descricao,
    valor: dados.valor,
    data: new Date(`${dados.data}T00:00:00Z`),
    pagaPelaCaixinha: dados.pagaPelaCaixinha,
    pagadorId: dados.pagaPelaCaixinha ? null : (dados.pagadorId ?? null),
    convidados: dados.convidados,
    observacaoConvidados: dados.observacaoConvidados?.trim() || null,
    parcelas: dados.parcelas,
  };
}

function participantesParaBanco(dados: DadosNotinha) {
  return dados.participantes.map((p) => ({ moradorId: p.moradorId, cotas: p.cotas }));
}

function comoMorador(dados: DadosNotinha, quem: User): DadosNotinha {
  return { ...dados, pagaPelaCaixinha: false, pagadorId: quem.id };
}

export async function listarNotinhas(quem: User, status?: StatusNotinha): Promise<Notinha[]> {
  const notinhas = await prisma.notinha.findMany({
    where: {
      status,
      enviadaPorId: quem.perfil === 'ADMIN' ? undefined : quem.id,
    },
    include: incluirNotinha,
    orderBy: [{ createdAt: 'desc' }],
  });
  return notinhas.map(paraNotinha);
}

export async function enviarNotinha(dados: DadosNotinha, quem: User): Promise<Notinha> {
  const final = comoMorador(dados, quem);
  await garantirMoradoresAtivos(final.participantes.map((p) => p.moradorId));

  const notinha = await prisma.notinha.create({
    data: {
      ...dadosParaBanco(final),
      enviadaPorId: quem.id,
      status: 'AGUARDANDO',
      participantes: { create: participantesParaBanco(final) },
    },
    include: incluirNotinha,
  });
  return paraNotinha(notinha);
}

function garantirPodeMexer(notinha: NotinhaDoBanco, quem: User) {
  if (quem.perfil === 'ADMIN') return;
  if (notinha.enviadaPorId !== quem.id) {
    throw new HttpError(403, 'Você só pode mexer nos gastos que você enviou.');
  }
  if (notinha.status !== 'AGUARDANDO') {
    throw new HttpError(409, 'Este gasto já foi analisado pelo administrador.');
  }
}

export async function substituirDados(id: string, dados: DadosNotinha) {
  await prisma.$transaction([
    prisma.participacaoNotinha.deleteMany({ where: { notinhaId: id } }),
    prisma.notinha.update({
      where: { id },
      data: {
        ...dadosParaBanco(dados),
        participantes: { create: participantesParaBanco(dados) },
      },
    }),
  ]);
}

export async function editarNotinhaPendente(
  id: string,
  dados: DadosNotinha,
  quem: User,
): Promise<Notinha> {
  const notinha = await buscarNotinha(id);
  garantirPodeMexer(notinha, quem);
  if (notinha.status !== 'AGUARDANDO') {
    throw new HttpError(409, 'Este gasto já foi analisado pelo administrador.');
  }

  const final = quem.perfil === 'ADMIN' ? dados : comoMorador(dados, quem);
  await garantirMoradoresAtivos(final.participantes.map((p) => p.moradorId));
  await substituirDados(id, final);
  return paraNotinha(await buscarNotinha(id));
}

export async function cancelarNotinhaPendente(id: string, quem: User) {
  const notinha = await buscarNotinha(id);
  garantirPodeMexer(notinha, quem);
  if (notinha.status === 'APROVADA') {
    throw new HttpError(409, 'Este gasto já foi aprovado.');
  }
  await prisma.notinha.delete({ where: { id } });
}
