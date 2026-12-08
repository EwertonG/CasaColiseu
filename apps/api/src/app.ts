import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { APP_NAME } from '@casacoliseu/shared';
import { env } from './env';
import { prisma } from './lib/prisma';
import { authRoutes } from './modules/auth/auth.routes';
import { maquinaRoutes } from './modules/maquina/maquina.routes';
import { moradoresRoutes } from './modules/moradores/moradores.routes';
import { contasRoutes } from './modules/contas/contas.routes';
import { notinhasRoutes } from './modules/notinhas/notinhas.routes';
import { tarefasRoutes } from './modules/tarefas/tarefas.routes';
import { comprasRoutes } from './modules/compras/compras.routes';
import { documentosRoutes } from './modules/documentos/documentos.routes';
import { rotaNaoEncontrada, tratarErros } from './middlewares/erros';

export function createApp() {
  const app = express();

  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(express.json());
  app.use(cookieParser());

  app.get('/health', async (_req, res) => {
    let db = 'ok';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'fora do ar';
    }
    res.json({ status: 'ok', app: APP_NAME, db });
  });

  app.use('/auth', authRoutes);
  app.use('/maquina', maquinaRoutes);
  app.use('/moradores', moradoresRoutes);
  app.use('/contas', contasRoutes);
  app.use('/notinhas', notinhasRoutes);
  app.use('/tarefas', tarefasRoutes);
  app.use('/compras', comprasRoutes);
  app.use('/documentos', documentosRoutes);

  app.use(rotaNaoEncontrada);
  app.use(tratarErros);

  return app;
}
