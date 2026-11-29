import { Router } from 'express';
import { z } from 'zod';
import { notinhaSchema, STATUS_NOTINHA } from '@casacoliseu/shared';
import { requireAuth, usuarioLogado } from '../../middlewares/auth';
import {
  cancelarNotinhaPendente,
  editarNotinhaPendente,
  enviarNotinha,
  listarNotinhas,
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
  res.status(201).json({ notinha: await enviarNotinha(dados, usuarioLogado(req)) });
});

notinhasRoutes.patch('/:id', async (req, res) => {
  const dados = notinhaSchema.parse(req.body);
  const notinha = await editarNotinhaPendente(req.params.id, dados, usuarioLogado(req));
  res.json({ notinha });
});

notinhasRoutes.delete('/:id', async (req, res) => {
  await cancelarNotinhaPendente(req.params.id, usuarioLogado(req));
  res.status(204).end();
});
