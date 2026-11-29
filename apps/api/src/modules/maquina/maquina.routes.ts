import { Router } from 'express';
import {
  criarPedidoTrocaSchema,
  dataMaquinaSchema,
  definirMoradoresDiaSchema,
  diaSemanaParamSchema,
  semanaQuerySchema,
} from '@casacoliseu/shared';
import { requireAdmin, requireAuth, usuarioLogado } from '../../middlewares/auth';
import {
  criarPedidoTroca,
  definirEscalaPadrao,
  definirMoradoresDoDia,
  gerarEscalaSemana,
  listarPedidosTroca,
} from './maquina.service';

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

maquinaRoutes.get('/trocas', async (req, res) => {
  res.json(await listarPedidosTroca(usuarioLogado(req).id));
});

maquinaRoutes.post('/trocas', async (req, res) => {
  const dados = criarPedidoTrocaSchema.parse(req.body);
  const pedido = await criarPedidoTroca(dados, usuarioLogado(req));
  res.status(201).json({ pedido });
});
