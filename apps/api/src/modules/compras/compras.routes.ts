import { Router } from 'express';
import { itemCasaSchema, quantidadeItemCasaSchema } from '@casacoliseu/shared';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import {
  ajustarQuantidade,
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

comprasRoutes.patch('/:id/quantidade', async (req, res) => {
  const { quantidade } = quantidadeItemCasaSchema.parse(req.body ?? {});
  res.json({ item: await ajustarQuantidade(String(req.params.id), quantidade) });
});
