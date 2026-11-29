const FUSO = 'America/Sao_Paulo';
const UM_DIA = 24 * 60 * 60 * 1000;

export const dataIsoRegex = /^\d{4}-\d{2}-\d{2}$/;

function paraUtc(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}

export function ehDataValida(iso: string) {
  if (!dataIsoRegex.test(iso)) return false;
  return paraUtc(iso).toISOString().slice(0, 10) === iso;
}

export function hojeIso(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora);
}

export function somarDias(iso: string, dias: number) {
  return new Date(paraUtc(iso).getTime() + dias * UM_DIA).toISOString().slice(0, 10);
}

export function diaDaSemana(iso: string) {
  return paraUtc(iso).getUTCDay() || 7;
}

export function inicioDaSemana(iso: string) {
  return somarDias(iso, 1 - diaDaSemana(iso));
}

export function semanaDe(iso: string) {
  const inicio = inicioDaSemana(iso);
  return { inicio, fim: somarDias(inicio, 6) };
}
