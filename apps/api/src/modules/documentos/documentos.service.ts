import {
  TIPOS_ARQUIVO_PERMITIDOS,
  type ConteudoPasta,
  type criarPastaSchema,
  type DocumentoItem,
  type HistoricoDocumentoItem,
  type ItemTrilhaPasta,
  type moverDocumentoSchema,
  type PastaItem,
  type PastaOpcao,
  type renomearDocumentoSchema,
  type renomearPastaSchema,
  type uploadCamposSchema,
} from '@casacoliseu/shared';
import { extname, parse } from 'node:path';
import type { z } from 'zod';
import type { Prisma, User } from '../../generated/prisma/client';
import { HttpError } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { storage } from './storage.service';

type NovaPasta = z.output<typeof criarPastaSchema>;
type EdicaoPasta = z.output<typeof renomearPastaSchema>;
type CamposUpload = z.output<typeof uploadCamposSchema>;
type RenomearDocumento = z.output<typeof renomearDocumentoSchema>;
type MoverDocumento = z.output<typeof moverDocumentoSchema>;

export const incluirDocumento = {
  enviadoPor: { select: { id: true, nome: true } },
  pasta: { select: { id: true, nome: true } },
} satisfies Prisma.DocumentoInclude;

type DocumentoDoBanco = Prisma.DocumentoGetPayload<{ include: typeof incluirDocumento }>;

const incluirPastaContagem = {
  _count: { select: { subpastas: true, documentos: true } },
} satisfies Prisma.PastaInclude;

type PastaDoBanco = Prisma.PastaGetPayload<{ include: typeof incluirPastaContagem }>;

export const incluirHistorico = {
  usuario: { select: { id: true, nome: true } },
} satisfies Prisma.HistoricoDocumentoInclude;

type HistoricoDoBanco = Prisma.HistoricoDocumentoGetPayload<{ include: typeof incluirHistorico }>;

export function paraDocumentoItem(doc: DocumentoDoBanco): DocumentoItem {
  return {
    id: doc.id,
    nome: doc.nome,
    nomeOriginal: doc.nomeOriginal,
    mimeType: doc.mimeType,
    tamanho: doc.tamanho,
    pastaId: doc.pastaId,
    pastaNome: doc.pasta?.nome ?? null,
    enviadoPor: doc.enviadoPor,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function paraPastaItem(pasta: PastaDoBanco): PastaItem {
  return {
    id: pasta.id,
    nome: pasta.nome,
    pastaPaiId: pasta.pastaPaiId,
    totalSubpastas: pasta._count.subpastas,
    totalDocumentos: pasta._count.documentos,
    createdAt: pasta.createdAt.toISOString(),
  };
}

export function paraHistoricoItem(h: HistoricoDoBanco): HistoricoDocumentoItem {
  return {
    id: h.id,
    documentoId: h.documentoId,
    nomeDocumento: h.nomeDocumento,
    acao: h.acao,
    valorAnterior: h.valorAnterior,
    valorNovo: h.valorNovo,
    detalhe: h.detalhe,
    usuario: h.usuario,
    createdAt: h.createdAt.toISOString(),
  };
}

export async function buscarPasta(id: string) {
  const pasta = await prisma.pasta.findUnique({ where: { id } });
  if (!pasta) throw new HttpError(404, 'Pasta não encontrada.');
  return pasta;
}

export async function montarTrilhaPasta(pastaId: string | null): Promise<ItemTrilhaPasta[]> {
  if (!pastaId) return [];
  const todas = await prisma.pasta.findMany({
    select: { id: true, nome: true, pastaPaiId: true },
  });
  const mapa = new Map(todas.map((p) => [p.id, p]));
  const trilha: ItemTrilhaPasta[] = [];
  const visitados = new Set<string>();
  let atualId: string | null = pastaId;

  while (atualId) {
    if (visitados.has(atualId)) break;
    visitados.add(atualId);
    const nodo = mapa.get(atualId);
    if (!nodo) throw new HttpError(404, 'Pasta não encontrada.');
    trilha.unshift({ id: nodo.id, nome: nodo.nome });
    atualId = nodo.pastaPaiId;
  }

  return trilha;
}

export async function caminhoTextoPasta(pastaId: string | null): Promise<string> {
  if (!pastaId) return 'Raiz';
  const trilha = await montarTrilhaPasta(pastaId);
  return trilha.map((t) => t.nome).join(' / ');
}

async function garantirNomePastaUnico(nome: string, pastaPaiId: string | null, ignorarId?: string) {
  const existente = await prisma.pasta.findFirst({
    where: {
      id: ignorarId ? { not: ignorarId } : undefined,
      pastaPaiId,
      nome: { equals: nome, mode: 'insensitive' },
    },
  });
  if (existente) {
    throw new HttpError(409, 'Já existe uma pasta com esse nome neste local.');
  }
}

export async function listarConteudoPasta(pastaId: string | null): Promise<ConteudoPasta> {
  const trilha = pastaId ? await montarTrilhaPasta(pastaId) : [];
  const pastaAtual = trilha.at(-1) ?? null;

  const [pastas, documentos] = await Promise.all([
    prisma.pasta.findMany({
      where: { pastaPaiId: pastaId },
      include: incluirPastaContagem,
      orderBy: { nome: 'asc' },
    }),
    prisma.documento.findMany({
      where: { pastaId },
      include: incluirDocumento,
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  return {
    pastaAtual,
    trilha,
    pastas: pastas.map(paraPastaItem),
    documentos: documentos.map(paraDocumentoItem),
  };
}

export async function listarTodasPastas(): Promise<PastaOpcao[]> {
  const todas = await prisma.pasta.findMany({
    select: { id: true, nome: true, pastaPaiId: true },
    orderBy: { nome: 'asc' },
  });
  const mapa = new Map(todas.map((p) => [p.id, p]));

  const opcoes: PastaOpcao[] = todas.map((p) => {
    const partes: string[] = [];
    const visitados = new Set<string>();
    let atual: typeof p | undefined = p;
    while (atual && !visitados.has(atual.id)) {
      visitados.add(atual.id);
      partes.unshift(atual.nome);
      atual = atual.pastaPaiId ? mapa.get(atual.pastaPaiId) : undefined;
    }
    return {
      id: p.id,
      nome: p.nome,
      pastaPaiId: p.pastaPaiId,
      caminho: partes.join(' / '),
    };
  });

  return opcoes.sort((a, b) => a.caminho.localeCompare(b.caminho, 'pt-BR'));
}

export async function criarPasta({ nome, pastaPaiId }: NovaPasta): Promise<PastaItem> {
  if (pastaPaiId) await buscarPasta(pastaPaiId);
  await garantirNomePastaUnico(nome, pastaPaiId);

  const pasta = await prisma.pasta.create({
    data: { nome, pastaPaiId },
    include: incluirPastaContagem,
  });
  return paraPastaItem(pasta);
}

export async function renomearPasta(id: string, { nome }: EdicaoPasta): Promise<PastaItem> {
  const atual = await buscarPasta(id);
  await garantirNomePastaUnico(nome, atual.pastaPaiId, id);

  const pasta = await prisma.pasta.update({
    where: { id },
    data: { nome },
    include: incluirPastaContagem,
  });
  return paraPastaItem(pasta);
}

export async function excluirPasta(id: string): Promise<void> {
  const pasta = await prisma.pasta.findUnique({
    where: { id },
    include: incluirPastaContagem,
  });
  if (!pasta) throw new HttpError(404, 'Pasta não encontrada.');

  if (pasta._count.subpastas > 0 || pasta._count.documentos > 0) {
    throw new HttpError(409, 'Não é possível excluir uma pasta que não está vazia.');
  }

  await prisma.pasta.delete({ where: { id } });
}

export async function listarDocumentosRecentes(): Promise<DocumentoItem[]> {
  const documentos = await prisma.documento.findMany({
    include: incluirDocumento,
    orderBy: { createdAt: 'desc' },
    take: 8,
  });
  return documentos.map(paraDocumentoItem);
}

export async function listarHistoricoDocumentos(): Promise<HistoricoDocumentoItem[]> {
  const registros = await prisma.historicoDocumento.findMany({
    include: incluirHistorico,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return registros.map(paraHistoricoItem);
}

type ArquivoRecebido = {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
};

function normalizarNomeOriginal(nome: string): string {
  const decodificado = Buffer.from(nome, 'latin1').toString('utf8');
  return decodificado.includes('\uFFFD') ? nome : decodificado;
}

export async function enviarDocumento(
  arquivo: ArquivoRecebido | undefined,
  campos: CamposUpload,
  usuario: User,
): Promise<DocumentoItem> {
  if (!arquivo) {
    throw new HttpError(400, 'Selecione um arquivo para enviar.');
  }
  if (arquivo.size === 0) {
    throw new HttpError(400, 'O arquivo enviado está vazio.');
  }
  if (!(TIPOS_ARQUIVO_PERMITIDOS as readonly string[]).includes(arquivo.mimetype)) {
    throw new HttpError(
      400,
      'Tipo de arquivo não permitido. Envie PDF, imagem, texto ou documento Office.',
    );
  }

  if (campos.pastaId) {
    await buscarPasta(campos.pastaId);
  }

  const nomeOriginal = normalizarNomeOriginal(arquivo.originalname).trim() || 'arquivo';
  const basePadrao = parse(nomeOriginal).name.trim() || nomeOriginal;
  const nomeExibicao = (campos.nome ?? basePadrao).slice(0, 120);
  const destinoTexto = await caminhoTextoPasta(campos.pastaId);

  const caminhoArquivo = await storage.salvar({
    buffer: arquivo.buffer,
    nomeOriginal,
    mimeType: arquivo.mimetype,
  });

  try {
    const documento = await prisma.$transaction(async (tx) => {
      const criado = await tx.documento.create({
        data: {
          nome: nomeExibicao,
          nomeOriginal,
          caminhoArquivo,
          mimeType: arquivo.mimetype,
          tamanho: arquivo.size,
          pastaId: campos.pastaId,
          enviadoPorId: usuario.id,
        },
        include: incluirDocumento,
      });

      await tx.historicoDocumento.create({
        data: {
          documentoId: criado.id,
          nomeDocumento: criado.nome,
          acao: 'ENVIADO',
          valorNovo: destinoTexto,
          detalhe: `Enviado em ${destinoTexto}`,
          usuarioId: usuario.id,
        },
      });

      return criado;
    });

    return paraDocumentoItem(documento);
  } catch (erro) {
    await storage.remover(caminhoArquivo);
    throw erro;
  }
}

export async function buscarDocumento(id: string) {
  const doc = await prisma.documento.findUnique({
    where: { id },
    include: incluirDocumento,
  });
  if (!doc) throw new HttpError(404, 'Documento não encontrado.');
  return doc;
}

function garantirPermissaoDocumento(enviadoPorId: string, usuario: User) {
  if (usuario.perfil !== 'ADMIN' && enviadoPorId !== usuario.id) {
    throw new HttpError(403, 'Só quem enviou o documento ou o administrador pode fazer isso.');
  }
}

export async function renomearDocumento(
  id: string,
  { nome }: RenomearDocumento,
  usuario: User,
): Promise<DocumentoItem> {
  const atual = await buscarDocumento(id);
  garantirPermissaoDocumento(atual.enviadoPorId, usuario);

  if (atual.nome === nome) {
    return paraDocumentoItem(atual);
  }

  const atualizado = await prisma.$transaction(async (tx) => {
    const doc = await tx.documento.update({
      where: { id },
      data: { nome },
      include: incluirDocumento,
    });

    await tx.historicoDocumento.create({
      data: {
        documentoId: doc.id,
        nomeDocumento: doc.nome,
        acao: 'RENOMEADO',
        valorAnterior: atual.nome,
        valorNovo: nome,
        detalhe: `De "${atual.nome}" para "${nome}"`,
        usuarioId: usuario.id,
      },
    });

    return doc;
  });

  return paraDocumentoItem(atualizado);
}

export async function moverDocumento(
  id: string,
  { pastaId }: MoverDocumento,
  usuario: User,
): Promise<DocumentoItem> {
  const atual = await buscarDocumento(id);
  garantirPermissaoDocumento(atual.enviadoPorId, usuario);

  if (pastaId) {
    await buscarPasta(pastaId);
  }

  if (atual.pastaId === pastaId) {
    return paraDocumentoItem(atual);
  }

  const [origemTexto, destinoTexto] = await Promise.all([
    caminhoTextoPasta(atual.pastaId),
    caminhoTextoPasta(pastaId),
  ]);

  const atualizado = await prisma.$transaction(async (tx) => {
    const doc = await tx.documento.update({
      where: { id },
      data: { pastaId },
      include: incluirDocumento,
    });

    await tx.historicoDocumento.create({
      data: {
        documentoId: doc.id,
        nomeDocumento: doc.nome,
        acao: 'MOVIDO',
        valorAnterior: origemTexto,
        valorNovo: destinoTexto,
        detalhe: `De ${origemTexto} para ${destinoTexto}`,
        usuarioId: usuario.id,
      },
    });

    return doc;
  });

  return paraDocumentoItem(atualizado);
}

export async function excluirDocumento(id: string, usuario: User): Promise<void> {
  const atual = await buscarDocumento(id);
  garantirPermissaoDocumento(atual.enviadoPorId, usuario);
  const origemTexto = await caminhoTextoPasta(atual.pastaId);

  await prisma.$transaction(async (tx) => {
    await tx.historicoDocumento.create({
      data: {
        documentoId: null,
        nomeDocumento: atual.nome,
        acao: 'EXCLUIDO',
        valorAnterior: origemTexto,
        detalhe: `Excluído de ${origemTexto}`,
        usuarioId: usuario.id,
      },
    });

    await tx.documento.delete({ where: { id } });
  });

  await storage.remover(atual.caminhoArquivo);
}

export async function prepararDownloadDocumento(id: string) {
  const doc = await buscarDocumento(id);
  const existe = await storage.existe(doc.caminhoArquivo);
  if (!existe) {
    throw new HttpError(404, 'Arquivo não encontrado no armazenamento.');
  }

  const extOriginal = extname(doc.nomeOriginal);
  const nomeComExt =
    extOriginal && !doc.nome.toLowerCase().endsWith(extOriginal.toLowerCase())
      ? `${doc.nome}${extOriginal}`
      : doc.nome;
  const fallbackAscii = nomeComExt.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');

  return {
    stream: storage.abrirStream(doc.caminhoArquivo),
    mimeType: doc.mimeType,
    tamanho: doc.tamanho,
    contentDisposition: `attachment; filename="${fallbackAscii}"; filename*=UTF-8''${encodeURIComponent(nomeComExt)}`,
  };
}
