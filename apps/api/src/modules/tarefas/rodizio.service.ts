import {
  gerarSemanaRodizio,
  hojeSaoPaulo,
  segundaDaSemana,
  semanasEntre,
  somarDias,
  type ConfigRodizio,
  type rodizioSchema,
} from '@casacoliseu/shared';
import type { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { HttpError } from '../../lib/http-error';
import { Prisma } from '../../generated/prisma/client';

type DadosRodizio = z.output<typeof rodizioSchema>;

const paraDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const paraIso = (data: Date) => data.toISOString().slice(0, 10);

export async function obterRodizio(): Promise<ConfigRodizio> {
  const [config, tarefas, ordem] = await Promise.all([
    prisma.configRodizio.findUnique({ where: { id: 'unica' } }),
    prisma.rodizioTarefa.findMany({ orderBy: { posicao: 'asc' } }),
    prisma.rodizioMorador.findMany({
      orderBy: { posicao: 'asc' },
      include: { morador: { select: { id: true, nome: true } } },
    }),
  ]);
  return {
    tarefas: tarefas.map(({ titulo, diasSemana }) => ({ titulo, diasSemana })),
    ordem: ordem.map(({ morador }) => morador),
    valeAPartirDe: config ? paraIso(config.valeAPartirDe) : null,
  };
}

export async function salvarRodizio(dados: DadosRodizio): Promise<ConfigRodizio> {
  const ativos = await prisma.user.count({ where: { id: { in: dados.ordem }, ativo: true } });
  if (ativos !== dados.ordem.length) {
    throw new HttpError(400, 'A ordem do rodízio só aceita moradores ativos.');
  }

  const valeAPartirDe = somarDias(segundaDaSemana(hojeSaoPaulo()), 7);

  await prisma.$transaction(async (tx) => {
    const atual = await tx.configRodizio.findUnique({ where: { id: 'unica' } });
    await tx.rodizioTarefa.deleteMany();
    await tx.rodizioMorador.deleteMany();
    await tx.rodizioTarefa.createMany({
      data: dados.tarefas.map((t, posicao) => ({ ...t, posicao })),
    });
    await tx.rodizioMorador.createMany({
      data: dados.ordem.map((moradorId, posicao) => ({ moradorId, posicao })),
    });
    await tx.configRodizio.upsert({
      where: { id: 'unica' },
      create: {
        id: 'unica',
        semanaReferencia: paraDate(valeAPartirDe),
        valeAPartirDe: paraDate(valeAPartirDe),
      },
      update: { valeAPartirDe: paraDate(valeAPartirDe), semanaReferencia: atual?.semanaReferencia },
    });
    await tx.tarefa.deleteMany({
      where: { rodizio: true, status: 'PENDENTE', prazo: { gte: paraDate(valeAPartirDe) } },
    });
    await tx.semanaRodizio.deleteMany({ where: { semana: { gte: paraDate(valeAPartirDe) } } });
  });

  return obterRodizio();
}

export async function garantirSemanaGerada(segunda: string) {
  const config = await prisma.configRodizio.findUnique({ where: { id: 'unica' } });
  if (!config || segunda < paraIso(config.valeAPartirDe)) return;
  if (await prisma.semanaRodizio.findUnique({ where: { semana: paraDate(segunda) } })) return;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.semanaRodizio.create({ data: { semana: paraDate(segunda) } });
      const [tarefas, ordem] = await Promise.all([
        tx.rodizioTarefa.findMany({ orderBy: { posicao: 'asc' } }),
        tx.rodizioMorador.findMany({
          where: { morador: { ativo: true } },
          orderBy: { posicao: 'asc' },
        }),
      ]);
      const geradas = gerarSemanaRodizio({
        tarefas,
        moradores: ordem.map((m) => m.moradorId),
        segunda,
        indiceSemana: semanasEntre(paraIso(config.semanaReferencia), segunda),
      });
      await tx.tarefa.createMany({
        data: geradas.map(({ titulo, prazo, moradorId }) => ({
          titulo,
          prazo: paraDate(prazo),
          responsavelId: moradorId,
          rodizio: true,
        })),
      });
    });
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') return;
    throw erro;
  }
}
