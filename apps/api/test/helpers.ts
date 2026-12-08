import bcrypt from 'bcryptjs';
import request from 'supertest';
import type { Express } from 'express';
import { COOKIE_SESSAO } from '../src/lib/sessao';
import { prisma } from '../src/lib/prisma';
import { limparDiretorioUploads } from '../src/modules/documentos/storage.service';
import type { Perfil } from '../src/generated/prisma/enums';

export const SENHA_TESTE = 'senha-de-teste';
const hash = bcrypt.hashSync(SENHA_TESTE, 4);

const criados: string[] = [];

type Opcoes = { nome?: string; perfil?: Perfil; ativo?: boolean; email?: string };

export async function criarUsuario({ nome, perfil = 'MORADOR', ativo = true, email }: Opcoes = {}) {
  const sufixo = Math.random().toString(36).slice(2, 10);
  const usuario = await prisma.user.create({
    data: {
      nome: nome ?? `Teste ${sufixo}`,
      usuario: `teste_${sufixo}`,
      email: email ?? null,
      senhaHash: hash,
      perfil,
      ativo,
    },
  });
  criados.push(usuario.id);
  return usuario;
}

export function rastrearUsuario(id: string) {
  criados.push(id);
}

export function sufixoAleatorio() {
  return Math.random().toString(36).slice(2, 10);
}

export async function limparUsuarios() {
  if (criados.length === 0) return;
  await prisma.user.deleteMany({ where: { id: { in: criados.splice(0) } } });
}

export async function limparContas() {
  await prisma.fechamento.deleteMany();
  await prisma.configuracaoPix.deleteMany();
}

export async function entrar(app: Express, usuario: string, senha = SENHA_TESTE) {
  const res = await request(app).post('/auth/login').send({ login: usuario, senha });
  const valor = res.headers['set-cookie'] as string[] | string | undefined;
  const cookies = Array.isArray(valor) ? valor : valor ? [valor] : [];
  const sessao = cookies.find((c) => c.startsWith(`${COOKIE_SESSAO}=`));
  if (!sessao) throw new Error(`Login falhou para ${usuario}: ${res.status}`);
  return sessao.split(';')[0];
}

export async function limparMaquina() {
  await prisma.pedidoTroca.deleteMany();
  await prisma.diaMaquina.deleteMany();
  await prisma.escalaPadrao.deleteMany();
}

export async function limparCompras() {
  await prisma.itemCasa.deleteMany();
}

export async function limparDocumentos() {
  await prisma.historicoDocumento.deleteMany();
  await prisma.documento.deleteMany();
  await prisma.pasta.deleteMany();
  await limparDiretorioUploads();
}

export async function limparRodizio() {
  await prisma.semanaRodizio.deleteMany();
  await prisma.rodizioTarefa.deleteMany();
  await prisma.rodizioMorador.deleteMany();
  await prisma.configRodizio.deleteMany();
}
