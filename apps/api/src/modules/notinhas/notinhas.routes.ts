import { Router } from 'express';
import { z } from 'zod';
import { notinhaSchema, STATUS_NOTINHA } from '@casacoliseu/shared';
import { requireAdmin, requireAuth, usuarioLogado } from '../../middlewares/auth';
import {
  aprovarNotinha,
  buscarNotinha,
  cancelarNotinhaPendente,
  editarNotinhaAprovada,
  editarNotinhaPendente,
  enviarNotinha,
  excluirNotinhaAprovada,
  lancarNotinhaDireto,
  listarNotinhas,
  recusarNotinha,
} from './notinhas.service';

export const notinhasRoutes = Router();

notinhasRoutes.use(requireAuth);

const filtro = z.object({ status: z.enum(STATUS_NOTINHA).optional() });

notinhasRoutes.get('/', async (req, res) => {
  const { status } = filtro.parse(req.query);
  res.json({ notinhas: await listarNotinhas(usuarioLogado(req), status) });
});

notinhasRoutes.post('/', async (req, res) => {
  const dados = notinhaSchema.parse(req.body);
  const quem = usuarioLogado(req);
  const notinha =
    quem.perfil === 'ADMIN'
      ? await lancarNotinhaDireto(dados, quem)
      : await enviarNotinha(dados, quem);
  res.status(201).json({ notinha });
});

notinhasRoutes.patch('/:id', async (req, res) => {
  const dados = notinhaSchema.parse(req.body);
  const quem = usuarioLogado(req);
  const atual = await buscarNotinha(req.params.id);
  const notinha =
    quem.perfil === 'ADMIN' && atual.status === 'APROVADA'
      ? await editarNotinhaAprovada(atual.id, dados)
      : await editarNotinhaPendente(atual.id, dados, quem);
  res.json({ notinha });
});

notinhasRoutes.delete('/:id', async (req, res) => {
  const quem = usuarioLogado(req);
  const atual = await buscarNotinha(req.params.id);
  if (quem.perfil === 'ADMIN' && atual.status === 'APROVADA') {
    await excluirNotinhaAprovada(atual.id);
  } else {
    await cancelarNotinhaPendente(atual.id, quem);
  }
  res.status(204).end();
});

notinhasRoutes.post('/:id/aprovar', requireAdmin, async (req, res) => {
  res.json({ notinha: await aprovarNotinha(String(req.params.id)) });
});

notinhasRoutes.post('/:id/recusar', requireAdmin, async (req, res) => {
  res.json({ notinha: await recusarNotinha(String(req.params.id)) });
});
