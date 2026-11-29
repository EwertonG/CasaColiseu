const nomes = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export type AnoMes = { ano: number; mes: number };

export function nomeDoMes(mes: number) {
  return nomes[mes - 1];
}

export function mesPorExtenso({ ano, mes }: AnoMes) {
  const nome = nomeDoMes(mes);
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`;
}

export function hojeNoBrasil() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

export function mesAtual(): AnoMes {
  const [ano, mes] = hojeNoBrasil().split('-').map(Number);
  return { ano, mes };
}

export function somarMeses({ ano, mes }: AnoMes, quantidade: number): AnoMes {
  const total = ano * 12 + (mes - 1) + quantidade;
  return { ano: Math.floor(total / 12), mes: (total % 12) + 1 };
}

export function dataCurta(iso: string) {
  const [, mes, dia] = iso.split('-');
  return `${dia}/${mes}`;
}
