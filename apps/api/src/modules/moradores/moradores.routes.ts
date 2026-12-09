import { Router } from 'express';
import {
  alterarStatusSchema,
  criarMoradorSchema,
  editarMoradorSchema,
  redefinirSenhaSchema,
} from '@casacoliseu/shared';
import { requireAdmin, requireAuth, usuarioLogado } from '../../middlewares/auth';
import {
  alterarStatus,
  criarMorador,
  editarMorador,
  listarAtivos,
  listarMoradores,
  redefinirSenha,
} from './moradores.service';

export const moradoresRoutes = Router();

moradoresRoutes.use(requireAuth);

moradoresRoutes.get('/ativos', async (_req, res) => {
  res.json({ moradores: await listarAtivos() });
});

moradoresRoutes.use(requireAdmin);

moradoresRoutes.get('/', async (_req, res) => {
  res.json({ moradores: await listarMoradores() });
});

moradoresRoutes.post('/', async (req, res) => {
  const dados = criarMoradorSchema.parse(req.body);
  res.status(201).json({ morador: await criarMorador(dados) });
});

moradoresRoutes.patch('/:id', async (req, res) => {
  const dados = editarMoradorSchema.parse(req.body);
  const morador = await editarMorador(req.params.id, dados, usuarioLogado(req));
  res.json({ morador });
});

moradoresRoutes.patch('/:id/status', async (req, res) => {
  const { ativo } = alterarStatusSchema.parse(req.body);
  const morador = await alterarStatus(req.params.id, ativo, usuarioLogado(req));
  res.json({ morador });
});

moradoresRoutes.put('/:id/senha', async (req, res) => {
  const { senha } = redefinirSenhaSchema.parse(req.body);
  await redefinirSenha(req.params.id, senha);
  res.status(204).end();
});
