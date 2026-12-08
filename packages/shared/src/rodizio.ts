import { z } from 'zod';
import { somarDias } from './datas';

export type TarefaFixa = { titulo: string; diasSemana: number[] };

type EntradaRodizio = { tarefas: TarefaFixa[]; moradores: string[]; indiceSemana: number };

export function semanasEntre(segundaInicial: string, segunda: string) {
  const dias =
    (Date.parse(`${segunda}T00:00:00Z`) - Date.parse(`${segundaInicial}T00:00:00Z`)) / 86_400_000;
  return Math.round(dias / 7);
}

export function atribuirRodizio({ tarefas, moradores, indiceSemana }: EntradaRodizio) {
  const total = moradores.length;
  if (total === 0) return [];
  return tarefas.map((tarefa, i) => ({
    ...tarefa,
    moradorId: moradores[(((i - indiceSemana) % total) + total) % total],
  }));
}

export function gerarSemanaRodizio(entrada: EntradaRodizio & { segunda: string }) {
  return atribuirRodizio(entrada)
    .flatMap(({ titulo, diasSemana, moradorId }) =>
      [...diasSemana]
        .sort((a, b) => a - b)
        .map((dia) => ({ titulo, prazo: somarDias(entrada.segunda, dia - 1), moradorId })),
    )
    .sort((a, b) => a.prazo.localeCompare(b.prazo));
}

export const rodizioSchema = z.object({
  tarefas: z
    .array(
      z.object({
        titulo: z
          .string({ error: 'Informe a tarefa.' })
          .trim()
          .min(3, 'Descreva a tarefa com pelo menos 3 letras.')
          .max(80, 'Use no máximo 80 caracteres.'),
        diasSemana: z
          .array(z.number().int().min(1).max(7), { error: 'Escolha os dias.' })
          .min(1, 'Escolha pelo menos um dia.')
          .refine((d) => new Set(d).size === d.length, 'Não repita o mesmo dia.'),
      }),
    )
    .max(30, 'No máximo 30 tarefas fixas.'),
  ordem: z
    .array(z.string().min(1))
    .max(50)
    .refine((ids) => new Set(ids).size === ids.length, 'Não repita o mesmo morador.'),
});

export type RodizioInput = z.input<typeof rodizioSchema>;

export type ConfigRodizio = {
  tarefas: TarefaFixa[];
  ordem: { id: string; nome: string }[];
  valeAPartirDe: string | null;
};
