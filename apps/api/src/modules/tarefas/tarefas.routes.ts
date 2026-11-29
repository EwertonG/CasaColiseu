import { Router } from 'express';
import { z } from 'zod';
import { dataIsoSchema, statusTarefaSchema } from '@casacoliseu/shared';
import { requireAuth, usuarioLogado } from '../../middlewares/auth';
import { listarSemana, marcarTarefa } from './tarefas.service';

export const tarefasRoutes = Router();

tarefasRoutes.use(requireAuth);

const consultaSemana = z.object({ semana: dataIsoSchema.optional() });

tarefasRoutes.get('/', async (req, res) => {
  const { semana } = consultaSemana.parse(req.query);
  res.json(await listarSemana(semana));
});

tarefasRoutes.patch('/:id/status', async (req, res) => {
  const { feita } = statusTarefaSchema.parse(req.body);
  const tarefa = await marcarTarefa(req.params.id, feita, usuarioLogado(req));
  res.json({ tarefa });
});
