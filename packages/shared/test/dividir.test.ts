import { describe, expect, it } from 'vitest';
import { dividirEmCotas, ErroDivisao } from '../src/contas/dividir';

const somar = (lista: number[]) => lista.reduce((s, v) => s + v, 0);

describe('dividirEmCotas', () => {
  it('divide igualmente quando a conta é exata', () => {
    expect(dividirEmCotas(40000, [1, 1, 1, 1, 1, 1, 1, 1])).toEqual(Array(8).fill(5000));
  });

  it('dá o centavo que sobra para os primeiros, sempre na mesma ordem', () => {
    expect(dividirEmCotas(1000, [1, 1, 1])).toEqual([334, 333, 333]);
    expect(dividirEmCotas(1001, [1, 1, 1])).toEqual([334, 334, 333]);
  });

  it('respeita as cotas', () => {
    expect(dividirEmCotas(1000, [1, 2, 2])).toEqual([200, 400, 400]);
    expect(dividirEmCotas(1000, [1, 2])).toEqual([333, 667]);
  });

  it('dá o centavo para quem tem o maior resto', () => {
    expect(dividirEmCotas(100, [1, 2])).toEqual([33, 67]);
  });

  it('nunca perde nem cria centavos', () => {
    let semente = 7;
    const aleatorio = (max: number) => {
      semente = (semente * 1103515245 + 12345) % 2 ** 31;
      return semente % max;
    };
    for (let i = 0; i < 500; i++) {
      const valor = aleatorio(1_000_000);
      const pesos = Array.from({ length: 1 + aleatorio(12) }, () => 1 + aleatorio(3));
      const partes = dividirEmCotas(valor, pesos);
      expect(somar(partes)).toBe(valor);
      partes.forEach((parte, j) => {
        const exato = (valor * pesos[j]) / somar(pesos);
        expect(Math.abs(parte - exato)).toBeLessThan(1);
      });
    }
  });

  it('aceita cota zero e valor zero', () => {
    expect(dividirEmCotas(900, [1, 0, 2])).toEqual([300, 0, 600]);
    expect(dividirEmCotas(0, [1, 1])).toEqual([0, 0]);
    expect(dividirEmCotas(0, [])).toEqual([]);
  });

  it('recusa entradas inválidas', () => {
    expect(() => dividirEmCotas(100, [])).toThrow(ErroDivisao);
    expect(() => dividirEmCotas(100, [0, 0])).toThrow(ErroDivisao);
    expect(() => dividirEmCotas(10.5, [1])).toThrow(ErroDivisao);
    expect(() => dividirEmCotas(-1, [1])).toThrow(ErroDivisao);
    expect(() => dividirEmCotas(100, [1.5])).toThrow(ErroDivisao);
  });
});
