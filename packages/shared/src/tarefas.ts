import { z } from 'zod';
import { dataIsoValida, hojeSaoPaulo, semanaDe } from './datas';

export const STATUS_TAREFA = ['PENDENTE', 'FEITA'] as const;
export type StatusTarefa = (typeof STATUS_TAREFA)[number];

export const dataIsoSchema = z
  .string({ error: 'Informe a data.' })
  .refine(dataIsoValida, 'Data inválida.');

export const tarefaSchema = z.object({
  titulo: z
    .string({ error: 'Informe a tarefa.' })
    .trim()
    .min(3, 'Descreva a tarefa com pelo menos 3 letras.')
    .max(80, 'Use no máximo 80 caracteres.'),
  responsavelId: z.string({ error: 'Escolha o responsável.' }).min(1, 'Escolha o responsável.'),
  prazo: dataIsoSchema,
});

export const statusTarefaSchema = z.object({
  feita: z.boolean({ error: 'Informe se a tarefa está feita.' }),
});

export function podeDesfazerTarefa(prazo: string, hoje = hojeSaoPaulo()) {
  return hoje <= semanaDe(prazo).fim;
}

export type TarefaInput = z.input<typeof tarefaSchema>;

export type Tarefa = {
  id: string;
  titulo: string;
  prazo: string;
  status: StatusTarefa;
  concluidaEm: string | null;
  rodizio: boolean;
  responsavel: { id: string; nome: string };
};

export type SemanaTarefas = {
  inicio: string;
  fim: string;
  tarefas: Tarefa[];
};

export const trocaTarefaSchema = z.object({
  minhaTarefaId: z.string({ error: 'Escolha a sua tarefa.' }).min(1, 'Escolha a sua tarefa.'),
  tarefaDeleId: z
    .string({ error: 'Escolha a tarefa do outro morador.' })
    .min(1, 'Escolha a tarefa do outro morador.'),
});

export type TrocaTarefaInput = z.input<typeof trocaTarefaSchema>;

type ResumoTarefa = { id: string; titulo: string; prazo: string };

export type PedidoTrocaTarefa = {
  id: string;
  status: 'PENDENTE' | 'ACEITO' | 'RECUSADO' | 'CANCELADO';
  solicitante: { id: string; nome: string };
  destinatario: { id: string; nome: string };
  tarefaSolicitante: ResumoTarefa;
  tarefaDestinatario: ResumoTarefa;
};

export type ListaTrocasTarefa = { recebidos: PedidoTrocaTarefa[]; enviados: PedidoTrocaTarefa[] };
