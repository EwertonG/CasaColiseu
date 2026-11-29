import { Router } from 'express';
import { contaFixaSchema, mesSchema, tipoContaFixaSchema } from '@casacoliseu/shared';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import { obterMes, salvarContaFixa } from './contas.service';

export const contasRoutes = Router();

contasRoutes.use(requireAuth);

contasRoutes.get('/:ano/:mes', async (req, res) => {
  const { ano, mes } = mesSchema.parse(req.params);
  res.json(await obterMes(ano, mes));
});

contasRoutes.put('/:ano/:mes/fixas/:tipo', requireAdmin, async (req, res) => {
  const { ano, mes } = mesSchema.parse(req.params);
  const tipo = tipoContaFixaSchema.parse(req.params.tipo);
  const dados = contaFixaSchema.parse(req.body);
  res.json(await salvarContaFixa(ano, mes, tipo, dados));
});
