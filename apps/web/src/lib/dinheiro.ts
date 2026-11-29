const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const espacoInseparavel = new RegExp(String.fromCharCode(160), 'g');

export function reais(centavos: number) {
  return formato.format(centavos / 100).replace(espacoInseparavel, ' ');
}

export function centavosParaTexto(centavos: number | null | undefined) {
  if (centavos == null) return '';
  return (centavos / 100).toFixed(2).replace('.', ',');
}

export function textoParaCentavos(texto: string): number | null {
  const limpo = texto
    .trim()
    .replace(/^R\$\s?/, '')
    .replace(/\s/g, '');
  if (!limpo) return null;
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return null;
  return Math.round(Number(normalizado) * 100);
}
