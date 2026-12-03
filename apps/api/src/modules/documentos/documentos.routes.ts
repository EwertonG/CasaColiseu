import { Router } from 'express';
import { z } from 'zod';
import { criarPastaSchema, renomearPastaSchema } from '@casacoliseu/shared';
import { requireAuth } from '../../middlewares/auth';
import {
  criarPasta,
  excluirPasta,
  listarConteudoPasta,
  listarDocumentosRecentes,
  listarHistoricoDocumentos,
  listarTodasPastas,
  renomearPasta,
} from './documentos.service';

export const documentosRoutes = Router();

documentosRoutes.use(requireAuth);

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
