import { Router, type RequestHandler } from 'express';
import multer, { MulterError } from 'multer';
import { z } from 'zod';
import {
  criarPastaSchema,
  moverDocumentoSchema,
  renomearDocumentoSchema,
  renomearPastaSchema,
  TAMANHO_MAXIMO_DOCUMENTO,
  uploadCamposSchema,
} from '@casacoliseu/shared';
import { HttpError } from '../../lib/http-error';
import { requireAuth, usuarioLogado } from '../../middlewares/auth';
import {
  criarPasta,
  enviarDocumento,
  excluirDocumento,
  excluirPasta,
  listarConteudoPasta,
  listarDocumentosRecentes,
  listarHistoricoDocumentos,
  listarTodasPastas,
  moverDocumento,
  prepararDownloadDocumento,
  renomearDocumento,
  renomearPasta,
} from './documentos.service';

export const documentosRoutes = Router();

documentosRoutes.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAMANHO_MAXIMO_DOCUMENTO },
});

const receberArquivo: RequestHandler = (req, res, next) => {
  upload.single('arquivo')(req, res, (erro: unknown) => {
    if (!erro) {
      next();
      return;
    }
    if (erro instanceof MulterError) {
      const mensagem =
        erro.code === 'LIMIT_FILE_SIZE'
          ? 'O arquivo pode ter no máximo 15 MB.'
          : 'Falha ao processar o arquivo enviado.';
      next(new HttpError(400, mensagem));
      return;
    }
    next(erro);
  });
};

const consultaPastaSchema = z.object({
  pastaId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

documentosRoutes.get('/', async (req, res) => {
  const { pastaId } = consultaPastaSchema.parse(req.query);
  res.json(await listarConteudoPasta(pastaId));
});

documentosRoutes.get('/pastas', async (_req, res) => {
  res.json({ pastas: await listarTodasPastas() });
});

documentosRoutes.post('/pastas', async (req, res) => {
  const dados = criarPastaSchema.parse(req.body);
  res.status(201).json({ pasta: await criarPasta(dados) });
});

documentosRoutes.patch('/pastas/:id', async (req, res) => {
  const dados = renomearPastaSchema.parse(req.body);
  res.json({ pasta: await renomearPasta(String(req.params.id), dados) });
});

documentosRoutes.delete('/pastas/:id', async (req, res) => {
  await excluirPasta(String(req.params.id));
  res.status(204).end();
});

documentosRoutes.get('/recentes', async (_req, res) => {
  res.json({ documentos: await listarDocumentosRecentes() });
});

documentosRoutes.get('/historico', async (_req, res) => {
  res.json({ historico: await listarHistoricoDocumentos() });
});

documentosRoutes.post('/upload', receberArquivo, async (req, res) => {
  const campos = uploadCamposSchema.parse(req.body ?? {});
  const documento = await enviarDocumento(req.file, campos, usuarioLogado(req));
  res.status(201).json({ documento });
});

documentosRoutes.get('/:id/download', async (req, res, next) => {
  const arquivo = await prepararDownloadDocumento(String(req.params.id));
  res.setHeader('Content-Type', arquivo.mimeType);
  res.setHeader('Content-Length', String(arquivo.tamanho));
  res.setHeader('Content-Disposition', arquivo.contentDisposition);
  arquivo.stream.on('error', next);
  arquivo.stream.pipe(res);
});

documentosRoutes.patch('/:id/renomear', async (req, res) => {
  const dados = renomearDocumentoSchema.parse(req.body);
  const documento = await renomearDocumento(String(req.params.id), dados, usuarioLogado(req));
  res.json({ documento });
});

documentosRoutes.patch('/:id/mover', async (req, res) => {
  const dados = moverDocumentoSchema.parse(req.body);
  const documento = await moverDocumento(String(req.params.id), dados, usuarioLogado(req));
  res.json({ documento });
});

documentosRoutes.delete('/:id', async (req, res) => {
  await excluirDocumento(String(req.params.id), usuarioLogado(req));
  res.status(204).end();
});
