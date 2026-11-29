import { z } from 'zod';

export const FUSO_CASA = 'America/Sao_Paulo';

export function hojeSaoPaulo(agora = new Date()): string {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO_CASA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora);
  const ano = partes.find((p) => p.type === 'year')!.value;
  const mes = partes.find((p) => p.type === 'month')!.value;
  const dia = partes.find((p) => p.type === 'day')!.value;
  return `${ano}-${mes}-${dia}`;
}

export function somarDias(data: string, dias: number): string {
  const [ano, mes, dia] = data.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

export function dataIsoValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}

export function diaSemanaDe(data: string): number {
  const [ano, mes, dia] = data.split('-').map(Number);
  const diaJs = new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
  return diaJs === 0 ? 7 : diaJs;
}

export function segundaDaSemana(data: string): string {
  return somarDias(data, 1 - diaSemanaDe(data));
}

export const dataMaquinaSchema = z
  .string({ error: 'Informe a data.' })
  .trim()
  .refine(dataIsoValida, 'Data inválida. Use o formato AAAA-MM-DD.');

export const semanaQuerySchema = z.object({
  inicio: dataMaquinaSchema.optional(),
});

export type MoradorEscala = {
  id: string;
  nome: string;
};

export type DiaEscala = {
  data: string;
  diaSemana: number;
  moradores: MoradorEscala[];
};

export type EscalaSemana = {
  inicio: string;
  fim: string;
  dias: DiaEscala[];
};
