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
  acertados: string[];
  pix: Pix | null;
};

export type Pix = { nomeRecebedor: string; chavePix: string };

export const pixSchema = z.object({
  nomeRecebedor: z
    .string({ error: 'Informe quem recebe.' })
    .trim()
    .min(2, 'Informe quem recebe.')
    .max(80, 'Use no máximo 80 caracteres.'),
  chavePix: z
    .string({ error: 'Informe a chave Pix.' })
    .trim()
    .min(3, 'Informe a chave Pix.')
    .max(120, 'Use no máximo 120 caracteres.'),
});

export const acertoSchema = z.object({
  acertado: z.boolean({ error: 'Informe se a conta foi acertada.' }),
});

const dataIso = z
  .string({ error: 'Informe a data.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.')
  .refine((iso) => new Date(`${iso}T00:00:00Z`).toISOString().startsWith(iso), 'Data inválida.');

export const STATUS_NOTINHA = ['AGUARDANDO', 'APROVADA', 'RECUSADA'] as const;
export type StatusNotinha = (typeof STATUS_NOTINHA)[number];

export const notinhaSchema = z
  .object({
    descricao: z
      .string({ error: 'Descreva o gasto.' })
      .trim()
      .min(3, 'Descreva o gasto com pelo menos 3 letras.')
      .max(80, 'Use no máximo 80 caracteres.'),
    valor: centavos.min(1, 'Informe o valor do gasto.'),
    data: dataIso,
    pagadorId: z.string().min(1).nullish(),
    pagaPelaCaixinha: z.boolean().default(false),
    participantes: z
      .array(
        z.object({
          moradorId: z.string().min(1),
          cotas: z.number().int().min(1, 'Cota mínima: 1.').max(5, 'Cota máxima: 5.'),
        }),
      )
      .max(50),
    convidados: z.number().int().min(0).max(50, 'No máximo 50 convidados.').default(0),
    observacaoConvidados: z.string().trim().max(300, 'Use no máximo 300 caracteres.').nullish(),
    parcelas: z.number().int().min(1).max(24, 'No máximo 24 parcelas.').default(1),
  })
  .refine((n) => n.pagaPelaCaixinha || n.participantes.length > 0 || n.convidados > 0, {
    message: 'Escolha quem participa da divisão.',
    path: ['participantes'],
  });

export type NotinhaInput = z.input<typeof notinhaSchema>;

export type Notinha = {
  id: string;
  descricao: string;
  valor: number;
  data: string;
  pagaPelaCaixinha: boolean;
  pagador: { id: string; nome: string } | null;
  enviadaPor: { id: string; nome: string };
  participantes: { moradorId: string; nome: string; cotas: number }[];
  convidados: number;
  observacaoConvidados: string | null;
  parcelas: number;
  status: StatusNotinha;
  criadaEm: string;
  lancamentos: { numero: number; ano: number; mes: number; valor: number }[];
};
