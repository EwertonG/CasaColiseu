import { z } from 'zod';
import { dataIsoValida } from './datas';

export const dataMaquinaSchema = z
  .string({ error: 'Informe a data.' })
  .trim()
  .refine(dataIsoValida, 'Data inválida. Use o formato AAAA-MM-DD.');

export const semanaQuerySchema = z.object({
  inicio: dataMaquinaSchema.optional(),
});

export const diaSemanaParamSchema = z.coerce
  .number({ error: 'Dia da semana inválido.' })
  .int('Dia da semana inválido.')
  .min(1, 'O dia da semana vai de 1 a 7.')
  .max(7, 'O dia da semana vai de 1 a 7.');

export const definirMoradoresDiaSchema = z.object({
  moradorIds: z
    .array(z.string({ error: 'Informe os moradores.' }).trim().min(1, 'Morador inválido.'), {
      error: 'Informe a lista de moradores.',
    })
    .max(2, 'Escolha no máximo 2 moradores.')
    .refine((ids) => new Set(ids).size === ids.length, 'Não repita o mesmo morador.'),
});

export type DefinirMoradoresDiaInput = z.input<typeof definirMoradoresDiaSchema>;

export type MoradorEscala = {
  id: string;
  nome: string;
};

export type DiaEscala = {
  data: string;
  diaSemana: number;
  moradores: MoradorEscala[];
};

export type DiaPadrao = {
  diaSemana: number;
  moradores: MoradorEscala[];
};

export type EscalaSemana = {
  inicio: string;
  fim: string;
  dias: DiaEscala[];
};

export const STATUS_TROCA = ['PENDENTE', 'ACEITO', 'RECUSADO', 'CANCELADO'] as const;
export type StatusTroca = (typeof STATUS_TROCA)[number];

export const criarPedidoTrocaSchema = z.object({
  meuDia: dataMaquinaSchema,
  comMoradorId: z
    .string({ error: 'Escolha com quem trocar.' })
    .trim()
    .min(1, 'Escolha com quem trocar.'),
  diaDele: dataMaquinaSchema,
});

export type CriarPedidoTrocaInput = z.input<typeof criarPedidoTrocaSchema>;

export type PedidoTroca = {
  id: string;
  diaSolicitante: string;
  diaDestinatario: string;
  status: StatusTroca;
  solicitante: MoradorEscala;
  destinatario: MoradorEscala;
};

export type ListaPedidosTroca = {
  recebidos: PedidoTroca[];
  enviados: PedidoTroca[];
};
