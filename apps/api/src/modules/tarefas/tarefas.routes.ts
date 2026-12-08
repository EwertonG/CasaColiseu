import { Router } from 'express';
import { z } from 'zod';
import {
  dataIsoSchema,
  rodizioSchema,
  statusTarefaSchema,
  tarefaSchema,
} from '@casacoliseu/shared';
import { requireAdmin, requireAuth, usuarioLogado } from '../../middlewares/auth';
import {
  criarTarefa,
  editarTarefa,
  excluirTarefa,
  listarSemana,
  marcarTarefa,
} from './tarefas.service';
import { obterRodizio, salvarRodizio } from './rodizio.service';

export const tarefasRoutes = Router();

tarefasRoutes.use(requireAuth);

const consultaSemana = z.object({ semana: dataIsoSchema.optional() });

tarefasRoutes.get('/rodizio', async (_req, res) => {
  res.json(await obterRodizio());
});

tarefasRoutes.put('/rodizio', requireAdmin, async (req, res) => {
  res.json(await salvarRodizio(rodizioSchema.parse(req.body)));
});

tarefasRoutes.get('/', async (req, res) => {
  const { semana } = consultaSemana.parse(req.query);
  res.json(await listarSemana(semana));
});

tarefasRoutes.patch('/:id/status', async (req, res) => {
  const { feita } = statusTarefaSchema.parse(req.body);
  const tarefa = await marcarTarefa(req.params.id, feita, usuarioLogado(req));
  res.json({ tarefa });
});

tarefasRoutes.post('/', requireAdmin, async (req, res) => {
  const tarefa = await criarTarefa(tarefaSchema.parse(req.body));
  res.status(201).json({ tarefa });
});

tarefasRoutes.patch('/:id', requireAdmin, async (req, res) => {
  const tarefa = await editarTarefa(String(req.params.id), tarefaSchema.parse(req.body));
  res.json({ tarefa });
});

tarefasRoutes.delete('/:id', requireAdmin, async (req, res) => {
  await excluirTarefa(String(req.params.id));
  res.status(204).end();
});
