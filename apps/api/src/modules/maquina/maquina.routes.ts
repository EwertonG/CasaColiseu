import { Router } from 'express';
import {
  dataMaquinaSchema,
  definirMoradoresDiaSchema,
  diaSemanaParamSchema,
  semanaQuerySchema,
} from '@casacoliseu/shared';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import { definirEscalaPadrao, definirMoradoresDoDia, gerarEscalaSemana } from './maquina.service';

export const maquinaRoutes = Router();

maquinaRoutes.use(requireAuth);

maquinaRoutes.get('/semana', async (req, res) => {
  const { inicio } = semanaQuerySchema.parse(req.query);
  res.json(await gerarEscalaSemana(inicio));
});

maquinaRoutes.put('/dia/:data', requireAdmin, async (req, res) => {
  const data = dataMaquinaSchema.parse(req.params.data);
  const { moradorIds } = definirMoradoresDiaSchema.parse(req.body);
  res.json({ dia: await definirMoradoresDoDia(data, moradorIds) });
});

maquinaRoutes.put('/padrao/:diaSemana', requireAdmin, async (req, res) => {
  const diaSemana = diaSemanaParamSchema.parse(req.params.diaSemana);
  const { moradorIds } = definirMoradoresDiaSchema.parse(req.body);
  res.json({ padrao: await definirEscalaPadrao(diaSemana, moradorIds) });
});
