import { z } from 'zod';

z.config(z.locales.ptBR());

export const APP_NAME = 'CasaColiseu';

export * from './auth';
export * from './contas/dividir';
export * from './contas/fechamento';
export * from './contas/api';
export * from './moradores';
