import { diaSemanaDe, hojeSaoPaulo, somarDias } from '@casacoliseu/shared';

const nomesDias = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

export function diaMes(iso: string) {
  const [, mes, dia] = iso.split('-');
  return `${dia}/${mes}`;
}

export function nomeDoDia(iso: string) {
  return nomesDias[diaSemanaDe(iso) - 1];
}

export function rotuloPrazo(iso: string, hoje = hojeSaoPaulo()) {
  if (iso === hoje) return `hoje, ${diaMes(iso)}`;
  if (iso === somarDias(hoje, 1)) return `amanhã, ${diaMes(iso)}`;
  return `${nomeDoDia(iso)}, ${diaMes(iso)}`;
}
