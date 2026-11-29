import { Router } from 'express';
import { z } from 'zod';
import { dataIsoSchema } from '@casacoliseu/shared';
import { requireAuth } from '../../middlewares/auth';
import { listarSemana } from './tarefas.service';

export const tarefasRoutes = Router();

tarefasRoutes.use(requireAuth);

const consultaSemana = z.object({ semana: dataIsoSchema.optional() });

tarefasRoutes.get('/', async (req, res) => {
  const { semana } = consultaSemana.parse(req.query);
  res.json(await listarSemana(semana));
});
