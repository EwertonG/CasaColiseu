import { Router } from 'express';
import { contaFixaSchema, mesSchema, tipoContaFixaSchema } from '@casacoliseu/shared';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import { salvarContaFixa } from './contas.service';

export const contasRoutes = Router();

contasRoutes.use(requireAuth);

contasRoutes.put('/:ano/:mes/fixas/:tipo', requireAdmin, async (req, res) => {
  const { ano, mes } = mesSchema.parse(req.params);
  const tipo = tipoContaFixaSchema.parse(req.params.tipo);
  const dados = contaFixaSchema.parse(req.body);
  res.json(await salvarContaFixa(ano, mes, tipo, dados));
});
