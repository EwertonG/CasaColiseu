import {
  diaSemanaDe,
  hojeSaoPaulo,
  segundaDaSemana,
  somarDias,
  type criarPedidoTrocaSchema,
  type DiaEscala,
  type DiaPadrao,
  type EscalaSemana,
  type ListaPedidosTroca,
  type PedidoTroca,
} from '@casacoliseu/shared';
import type { z } from 'zod';
import type { User } from '../../generated/prisma/client';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';

type NovoPedidoTroca = z.output<typeof criarPedidoTrocaSchema>;

export function paraDateBanco(dataIso: string): Date {
  return new Date(`${dataIso}T00:00:00.000Z`);
}

export function paraDataIso(data: Date): string {
  return data.toISOString().slice(0, 10);
}

const selecaoMoradoresAtivos = {
  where: { ativo: true },
  orderBy: { nome: 'asc' as const },
  select: { id: true, nome: true },
};

export async function garantirDiaMaquina(dataIso: string) {
  const dataBanco = paraDateBanco(dataIso);
  const existente = await prisma.diaMaquina.findUnique({ where: { data: dataBanco } });
  if (existente) return existente;

  const padrao = await prisma.escalaPadrao.findUnique({
    where: { diaSemana: diaSemanaDe(dataIso) },
    include: { moradores: { where: { ativo: true }, select: { id: true } } },
  });
  const ids = padrao?.moradores.map((m) => m.id) ?? [];

  return prisma.diaMaquina.upsert({
    where: { data: dataBanco },
    update: {},
    create: {
      data: dataBanco,
      moradores: { connect: ids.map((id) => ({ id })) },
    },
  });
}

export async function gerarEscalaSemana(inicio?: string): Promise<EscalaSemana> {
  const segunda = segundaDaSemana(inicio ?? hojeSaoPaulo());
  const datas = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
  const datasBanco = datas.map(paraDateBanco);

  const existentes = await prisma.diaMaquina.findMany({
    where: { data: { in: datasBanco } },
    select: { data: true },
  });
  const existentesSet = new Set(existentes.map((d) => paraDataIso(d.data)));
  const faltantes = datas.filter((d) => !existentesSet.has(d));

  if (faltantes.length > 0) {
    const padroes = await prisma.escalaPadrao.findMany({
      where: { diaSemana: { in: faltantes.map(diaSemanaDe) } },
      include: { moradores: { where: { ativo: true }, select: { id: true } } },
    });
    const padraoPorDia = new Map(padroes.map((p) => [p.diaSemana, p.moradores.map((m) => m.id)]));

    for (const dataIso of faltantes) {
      const ids = padraoPorDia.get(diaSemanaDe(dataIso)) ?? [];
      await prisma.diaMaquina.upsert({
        where: { data: paraDateBanco(dataIso) },
        update: {},
        create: {
          data: paraDateBanco(dataIso),
          moradores: { connect: ids.map((id) => ({ id })) },
        },
      });
    }
  }

  const registros = await prisma.diaMaquina.findMany({
    where: { data: { in: datasBanco } },
    orderBy: { data: 'asc' },
    include: { moradores: selecaoMoradoresAtivos },
  });

  const dias: DiaEscala[] = registros.map((r) => {
    const data = paraDataIso(r.data);
    return {
      data,
      diaSemana: diaSemanaDe(data),
      moradores: r.moradores,
    };
  });

  return {
    inicio: segunda,
    fim: datas[6],
    dias,
  };
}

async function validarMoradoresAtivos(moradorIds: string[]) {
  if (moradorIds.length === 0) return;
  const encontrados = await prisma.user.findMany({
    where: { id: { in: moradorIds }, ativo: true },
    select: { id: true },
  });
  if (encontrados.length !== moradorIds.length) {
    throw new HttpError(400, 'Escolha apenas moradores ativos.');
  }
}

export async function definirMoradoresDoDia(
  dataIso: string,
  moradorIds: string[],
): Promise<DiaEscala> {
  await validarMoradoresAtivos(moradorIds);
  const dataBanco = paraDateBanco(dataIso);
  const conexoes = moradorIds.map((id) => ({ id }));

  const registro = await prisma.diaMaquina.upsert({
    where: { data: dataBanco },
    update: { moradores: { set: conexoes } },
    create: { data: dataBanco, moradores: { connect: conexoes } },
    include: { moradores: selecaoMoradoresAtivos },
  });

  return {
    data: dataIso,
    diaSemana: diaSemanaDe(dataIso),
    moradores: registro.moradores,
  };
}

export async function definirEscalaPadrao(
  diaSemana: number,
  moradorIds: string[],
): Promise<DiaPadrao> {
  await validarMoradoresAtivos(moradorIds);
  const conexoes = moradorIds.map((id) => ({ id }));

  const registro = await prisma.escalaPadrao.upsert({
    where: { diaSemana },
    update: { moradores: { set: conexoes } },
    create: { diaSemana, moradores: { connect: conexoes } },
    include: { moradores: selecaoMoradoresAtivos },
  });

  return {
    diaSemana,
    moradores: registro.moradores,
  };
}

const includePedidoTroca = {
  solicitante: { select: { id: true, nome: true } },
  destinatario: { select: { id: true, nome: true } },
} as const;

function paraPedidoTroca(registro: {
  id: string;
  diaSolicitante: Date;
  diaDestinatario: Date;
  status: PedidoTroca['status'];
  solicitante: { id: string; nome: string };
  destinatario: { id: string; nome: string };
}): PedidoTroca {
  return {
    id: registro.id,
    diaSolicitante: paraDataIso(registro.diaSolicitante),
    diaDestinatario: paraDataIso(registro.diaDestinatario),
    status: registro.status,
    solicitante: registro.solicitante,
    destinatario: registro.destinatario,
  };
}

export async function listarPedidosTroca(usuarioId: string): Promise<ListaPedidosTroca> {
  const registros = await prisma.pedidoTroca.findMany({
    where: {
      status: 'PENDENTE',
      solicitante: { ativo: true },
      destinatario: { ativo: true },
      OR: [{ destinatarioId: usuarioId }, { solicitanteId: usuarioId }],
    },
    orderBy: { createdAt: 'desc' },
    include: includePedidoTroca,
  });

  const recebidos: PedidoTroca[] = [];
  const enviados: PedidoTroca[] = [];

  for (const r of registros) {
    if (r.destinatarioId === usuarioId) recebidos.push(paraPedidoTroca(r));
    if (r.solicitanteId === usuarioId) enviados.push(paraPedidoTroca(r));
  }

  return { recebidos, enviados };
}

export async function criarPedidoTroca(
  dados: NovoPedidoTroca,
  solicitante: User,
): Promise<PedidoTroca> {
  if (dados.comMoradorId === solicitante.id) {
    throw new HttpError(400, 'Você não pode pedir troca consigo mesmo.');
  }
  if (dados.meuDia === dados.diaDele) {
    throw new HttpError(400, 'Escolha dias diferentes para a troca.');
  }

  const hoje = hojeSaoPaulo();
  if (dados.meuDia < hoje || dados.diaDele < hoje) {
    throw new HttpError(400, 'Os dias da troca precisam ser hoje ou no futuro.');
  }

  const destinatario = await prisma.user.findUnique({ where: { id: dados.comMoradorId } });
  if (!destinatario || !destinatario.ativo) {
    throw new HttpError(400, 'Morador inválido ou inativo.');
  }

  await garantirDiaMaquina(dados.meuDia);
  await garantirDiaMaquina(dados.diaDele);

  const dataMeuDia = paraDateBanco(dados.meuDia);
  const dataDiaDele = paraDateBanco(dados.diaDele);

  const [meuDiaReg, diaDeleReg] = await Promise.all([
    prisma.diaMaquina.findUniqueOrThrow({
      where: { data: dataMeuDia },
      include: { moradores: selecaoMoradoresAtivos },
    }),
    prisma.diaMaquina.findUniqueOrThrow({
      where: { data: dataDiaDele },
      include: { moradores: selecaoMoradoresAtivos },
    }),
  ]);

  const idsMeuDia = meuDiaReg.moradores.map((m) => m.id);
  const idsDiaDele = diaDeleReg.moradores.map((m) => m.id);

  if (!idsMeuDia.includes(solicitante.id)) {
    throw new HttpError(400, 'Você não está escalado no dia informado.');
  }
  if (!idsDiaDele.includes(dados.comMoradorId)) {
    throw new HttpError(400, 'Esse morador não está escalado no dia pedido.');
  }
  if (idsMeuDia.includes(dados.comMoradorId)) {
    throw new HttpError(400, 'Esse morador já está escalado no seu dia.');
  }
  if (idsDiaDele.includes(solicitante.id)) {
    throw new HttpError(400, 'Você já está escalado no dia pedido.');
  }

  const duplicado = await prisma.pedidoTroca.findFirst({
    where: {
      status: 'PENDENTE',
      OR: [
        {
          solicitanteId: solicitante.id,
          destinatarioId: dados.comMoradorId,
          diaSolicitante: dataMeuDia,
          diaDestinatario: dataDiaDele,
        },
        {
          solicitanteId: dados.comMoradorId,
          destinatarioId: solicitante.id,
          diaSolicitante: dataDiaDele,
          diaDestinatario: dataMeuDia,
        },
      ],
    },
  });

  if (duplicado) {
    throw new HttpError(409, 'Já existe um pedido de troca pendente para esses dias.');
  }

  const criado = await prisma.pedidoTroca.create({
    data: {
      solicitanteId: solicitante.id,
      destinatarioId: dados.comMoradorId,
      diaSolicitante: dataMeuDia,
      diaDestinatario: dataDiaDele,
    },
    include: includePedidoTroca,
  });

  return paraPedidoTroca(criado);
}
