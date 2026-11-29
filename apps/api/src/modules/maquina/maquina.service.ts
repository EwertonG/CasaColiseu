import {
  diaSemanaDe,
  hojeSaoPaulo,
  segundaDaSemana,
  somarDias,
  type DiaEscala,
  type DiaPadrao,
  type EscalaSemana,
} from '@casacoliseu/shared';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';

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
