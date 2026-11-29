export class ErroDivisao extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErroDivisao';
  }
}

export function dividirEmCotas(valor: number, pesos: number[]): number[] {
  if (!Number.isInteger(valor) || valor < 0) {
    throw new ErroDivisao(
      'O valor precisa ser um número inteiro de centavos, maior ou igual a zero.',
    );
  }
  if (pesos.some((peso) => !Number.isInteger(peso) || peso < 0)) {
    throw new ErroDivisao('As cotas precisam ser números inteiros maiores ou iguais a zero.');
  }

  const totalPesos = pesos.reduce((soma, peso) => soma + peso, 0);
  if (totalPesos === 0) {
    if (valor === 0) return pesos.map(() => 0);
    throw new ErroDivisao('Não há ninguém para dividir o valor.');
  }

  const partes = pesos.map((peso) => Math.floor((valor * peso) / totalPesos));
  let sobra = valor - partes.reduce((soma, parte) => soma + parte, 0);

  const ordem = pesos
    .map((peso, indice) => ({ indice, resto: (valor * peso) % totalPesos }))
    .filter(({ resto }) => resto > 0)
    .sort((a, b) => b.resto - a.resto || a.indice - b.indice);

  for (const { indice } of ordem) {
    if (sobra === 0) break;
    partes[indice] += 1;
    sobra -= 1;
  }

  return partes;
}
