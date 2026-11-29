import { Router } from 'express';
import {
  acertoSchema,
  contaFixaSchema,
  mesSchema,
  pixSchema,
  tipoContaFixaSchema,
} from '@casacoliseu/shared';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import {
  fecharMes,
  marcarAcerto,
  obterMes,
  obterPix,
  reabrirMes,
  salvarContaFixa,
  salvarPix,
} from './contas.service';

export const contasRoutes = Router();

contasRoutes.use(requireAuth);

contasRoutes.get('/pix', async (_req, res) => {
  res.json({ pix: await obterPix() });
});

contasRoutes.put('/pix', requireAdmin, async (req, res) => {
  res.json({ pix: await salvarPix(pixSchema.parse(req.body)) });
});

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

contasRoutes.post('/:ano/:mes/fechar', requireAdmin, async (req, res) => {
  const { ano, mes } = mesSchema.parse(req.params);
  res.json(await fecharMes(ano, mes));
});

contasRoutes.post('/:ano/:mes/reabrir', requireAdmin, async (req, res) => {
  const { ano, mes } = mesSchema.parse(req.params);
  res.json(await reabrirMes(ano, mes));
});

contasRoutes.put('/:ano/:mes/acertos/:moradorId', requireAdmin, async (req, res) => {
  const { ano, mes } = mesSchema.parse(req.params);
  const { acertado } = acertoSchema.parse(req.body);
  res.json(await marcarAcerto(ano, mes, String(req.params.moradorId), acertado));
});
