import { Router } from 'express';
import { semanaQuerySchema } from '@casacoliseu/shared';
import { requireAuth } from '../../middlewares/auth';
import { gerarEscalaSemana } from './maquina.service';

export const maquinaRoutes = Router();

maquinaRoutes.use(requireAuth);

maquinaRoutes.get('/semana', async (req, res) => {
  const { inicio } = semanaQuerySchema.parse(req.query);
  res.json(await gerarEscalaSemana(inicio));
});
