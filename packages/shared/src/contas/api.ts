import { z } from 'zod';
import { TIPOS_CONTA_FIXA, type ResultadoFechamento, type TipoContaFixa } from './fechamento';

export const mesSchema = z.object({
  ano: z.coerce.number().int().min(2020, 'Ano inválido.').max(2100, 'Ano inválido.'),
  mes: z.coerce.number().int().min(1, 'Mês inválido.').max(12, 'Mês inválido.'),
});

export const tipoContaFixaSchema = z.enum(TIPOS_CONTA_FIXA, { error: 'Conta inválida.' });

const centavos = z
  .number({ error: 'Informe o valor.' })
  .int('Use valores em centavos.')
  .min(0, 'O valor não pode ser negativo.')
  .max(100_000_000, 'Valor alto demais.');

export const contaFixaSchema = z.object({
  valor: centavos,
  participantes: z
    .array(
      z.object({
        moradorId: z.string().min(1),
        valorFixo: centavos.nullish(),
      }),
    )
    .max(50),
});

export type ContaFixaInput = z.input<typeof contaFixaSchema>;

export type StatusMes = 'NAO_INICIADO' | 'ABERTO' | 'FECHADO';

export type ContaFixaDoMes = {
  tipo: TipoContaFixa;
  valor: number;
  lancada: boolean;
  participantes: { moradorId: string; valorFixo: number | null }[];
};

export type FechamentoDoMes = {
  ano: number;
  mes: number;
  status: StatusMes;
  fechadoEm: string | null;
  moradores: { id: string; nome: string }[];
  contasFixas: ContaFixaDoMes[];
  resultado: ResultadoFechamento;
};
