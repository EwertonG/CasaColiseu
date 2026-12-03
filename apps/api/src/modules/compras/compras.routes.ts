import { Router } from 'express';
import { itemCasaSchema, statusItemCasaSchema } from '@casacoliseu/shared';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import {
  alternarStatusItem,
  criarItem,
  editarItem,
  excluirItem,
  listarItens,
} from './compras.service';

export const comprasRoutes = Router();

comprasRoutes.use(requireAuth);

comprasRoutes.get('/', async (_req, res) => {
  res.json({ itens: await listarItens() });
});

comprasRoutes.post('/', requireAdmin, async (req, res) => {
  const dados = itemCasaSchema.parse(req.body);
  res.status(201).json({ item: await criarItem(dados) });
});

comprasRoutes.put('/:id', requireAdmin, async (req, res) => {
  const dados = itemCasaSchema.parse(req.body);
  res.json({ item: await editarItem(String(req.params.id), dados) });
});

comprasRoutes.delete('/:id', requireAdmin, async (req, res) => {
  await excluirItem(String(req.params.id));
  res.status(204).end();
});

comprasRoutes.patch('/:id/status', async (req, res) => {
  const { emFalta } = statusItemCasaSchema.parse(req.body ?? {});
  res.json({ item: await alternarStatusItem(String(req.params.id), emFalta) });
});
