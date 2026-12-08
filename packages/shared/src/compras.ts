import { z } from 'zod';

export const itemCasaSchema = z.object({
  nome: z
    .string({ error: 'Informe o nome do item.' })
    .trim()
    .min(2, 'O nome precisa ter pelo menos 2 caracteres.')
    .max(80, 'O nome pode ter no máximo 80 caracteres.'),
});

export const statusItemCasaSchema = z
  .object({
    emFalta: z.boolean({ error: 'Informe um status válido.' }).optional(),
  })
  .default({});

export type ItemCasaInput = z.input<typeof itemCasaSchema>;

export type ItemCasa = {
  id: string;
  nome: string;
  emFalta: boolean;
};
