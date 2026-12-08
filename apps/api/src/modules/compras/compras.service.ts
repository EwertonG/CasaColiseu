import type { ItemCasa, itemCasaSchema } from '@casacoliseu/shared';
import type { z } from 'zod';
import type { ItemCasa as ItemCasaBanco } from '../../generated/prisma/client';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';

type DadosItem = z.output<typeof itemCasaSchema>;

function paraItemCasa(item: ItemCasaBanco): ItemCasa {
  return {
    id: item.id,
    nome: item.nome,
    emFalta: item.emFalta,
  };
}

async function buscarItem(id: string): Promise<ItemCasaBanco> {
  const item = await prisma.itemCasa.findUnique({ where: { id } });
  if (!item) throw new HttpError(404, 'Item não encontrado.');
  return item;
}

async function garantirNomeUnico(nome: string, ignorarId?: string) {
  const existente = await prisma.itemCasa.findFirst({
    where: {
      id: ignorarId ? { not: ignorarId } : undefined,
      nome: { equals: nome, mode: 'insensitive' },
    },
  });
  if (existente) {
    throw new HttpError(409, 'Já existe um item com esse nome.');
  }
}

export async function listarItens(): Promise<ItemCasa[]> {
  const itens = await prisma.itemCasa.findMany({
    orderBy: [{ emFalta: 'desc' }, { nome: 'asc' }],
  });
  return itens.map(paraItemCasa);
}

export async function criarItem({ nome }: DadosItem): Promise<ItemCasa> {
  await garantirNomeUnico(nome);
  const item = await prisma.itemCasa.create({ data: { nome } });
  return paraItemCasa(item);
}

export async function editarItem(id: string, { nome }: DadosItem): Promise<ItemCasa> {
  await buscarItem(id);
  await garantirNomeUnico(nome, id);
  const item = await prisma.itemCasa.update({ where: { id }, data: { nome } });
  return paraItemCasa(item);
}

export async function excluirItem(id: string): Promise<void> {
  await buscarItem(id);
  await prisma.itemCasa.delete({ where: { id } });
}

export async function alternarStatusItem(id: string, emFalta?: boolean): Promise<ItemCasa> {
  const atual = await buscarItem(id);
  const item = await prisma.itemCasa.update({
    where: { id },
    data: { emFalta: emFalta ?? !atual.emFalta },
  });
  return paraItemCasa(item);
}
