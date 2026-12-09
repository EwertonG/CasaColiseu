import { z } from 'zod';

const quantidade = (erro: string) =>
  z
    .number({ error: erro })
    .int(erro)
    .min(0, 'A quantidade não pode ser negativa.')
    .max(9999, 'A quantidade pode ser no máximo 9999.');

export const itemCasaSchema = z.object({
  nome: z
    .string({ error: 'Informe o nome do item.' })
    .trim()
    .min(2, 'O nome precisa ter pelo menos 2 caracteres.')
    .max(80, 'O nome pode ter no máximo 80 caracteres.'),
  quantidade: quantidade('Informe uma quantidade inteira.').default(0),
  unidade: z
    .string({ error: 'Informe a unidade.' })
    .trim()
    .min(1, 'Informe a unidade.')
    .max(20, 'A unidade pode ter no máximo 20 caracteres.')
    .default('unidade'),
  minimo: quantidade('Informe um mínimo inteiro.').default(1),
});

export const quantidadeItemCasaSchema = z.object({
  quantidade: quantidade('Informe uma quantidade inteira.'),
});

export type ItemCasaInput = z.input<typeof itemCasaSchema>;

export type ItemCasa = {
  id: string;
  nome: string;
  quantidade: number;
  unidade: string;
  minimo: number;
  emFalta: boolean;
  acabando: boolean;
};
