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
    quantidade: item.quantidade,
    unidade: item.unidade,
    minimo: item.minimo,
    emFalta: item.quantidade === 0,
    acabando: item.quantidade > 0 && item.quantidade < item.minimo,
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
  const itens = await prisma.itemCasa.findMany({ orderBy: { nome: 'asc' } });
  const prioridade = (i: ItemCasa) => (i.emFalta ? 0 : i.acabando ? 1 : 2);
  return itens.map(paraItemCasa).sort((a, b) => prioridade(a) - prioridade(b));
}

export async function criarItem(dados: DadosItem): Promise<ItemCasa> {
  await garantirNomeUnico(dados.nome);
  const item = await prisma.itemCasa.create({ data: dados });
  return paraItemCasa(item);
}

export async function editarItem(id: string, dados: DadosItem): Promise<ItemCasa> {
  await buscarItem(id);
  await garantirNomeUnico(dados.nome, id);
  const item = await prisma.itemCasa.update({ where: { id }, data: dados });
  return paraItemCasa(item);
}

export async function excluirItem(id: string): Promise<void> {
  await buscarItem(id);
  await prisma.itemCasa.delete({ where: { id } });
}

export async function ajustarQuantidade(id: string, quantidade: number): Promise<ItemCasa> {
  await buscarItem(id);
  const item = await prisma.itemCasa.update({ where: { id }, data: { quantidade } });
  return paraItemCasa(item);
}
