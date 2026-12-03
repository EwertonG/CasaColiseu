import { z } from 'zod';

export const ACOES_DOCUMENTO = ['ENVIADO', 'RENOMEADO', 'MOVIDO', 'EXCLUIDO'] as const;
export type AcaoDocumento = (typeof ACOES_DOCUMENTO)[number];

export const TAMANHO_MAXIMO_DOCUMENTO = 15 * 1024 * 1024;

export const TIPOS_ARQUIVO_PERMITIDOS = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const;

const nomeTexto = z
  .string({ error: 'Informe o nome.' })
  .trim()
  .min(1, 'Informe o nome.')
  .max(120, 'O nome pode ter no máximo 120 caracteres.');

const idOpcional = z
  .union([z.literal(''), z.string().trim().min(1)])
  .nullish()
  .transform((valor) => valor || null);

export const criarPastaSchema = z.object({
  nome: nomeTexto,
  pastaPaiId: idOpcional,
});

export const renomearPastaSchema = z.object({
  nome: nomeTexto,
});

export const renomearDocumentoSchema = z.object({
  nome: nomeTexto,
});

export const moverDocumentoSchema = z.object({
  pastaId: idOpcional,
});

export const uploadCamposSchema = z.object({
  nome: z
    .string()
    .trim()
    .max(120, 'O nome pode ter no máximo 120 caracteres.')
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  pastaId: idOpcional,
});

export type CriarPastaInput = z.input<typeof criarPastaSchema>;
export type RenomearPastaInput = z.input<typeof renomearPastaSchema>;
export type RenomearDocumentoInput = z.input<typeof renomearDocumentoSchema>;
export type MoverDocumentoInput = z.input<typeof moverDocumentoSchema>;

export type ItemTrilhaPasta = {
  id: string;
  nome: string;
};

export type PastaItem = {
  id: string;
  nome: string;
  pastaPaiId: string | null;
  totalSubpastas: number;
  totalDocumentos: number;
  createdAt: string;
};

export type PastaOpcao = {
  id: string;
  nome: string;
  pastaPaiId: string | null;
  caminho: string;
};

export type DocumentoItem = {
  id: string;
  nome: string;
  nomeOriginal: string;
  mimeType: string;
  tamanho: number;
  pastaId: string | null;
  pastaNome: string | null;
  enviadoPor: { id: string; nome: string };
  createdAt: string;
  updatedAt: string;
};

export type ConteudoPasta = {
  pastaAtual: ItemTrilhaPasta | null;
  trilha: ItemTrilhaPasta[];
  pastas: PastaItem[];
  documentos: DocumentoItem[];
};

export type HistoricoDocumentoItem = {
  id: string;
  documentoId: string | null;
  nomeDocumento: string;
  acao: AcaoDocumento;
  valorAnterior: string | null;
  valorNovo: string | null;
  detalhe: string | null;
  usuario: { id: string; nome: string };
  createdAt: string;
};
