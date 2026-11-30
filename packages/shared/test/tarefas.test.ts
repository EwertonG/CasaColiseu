import { describe, expect, it } from 'vitest';
import { podeDesfazerTarefa } from '../src/tarefas';

describe('podeDesfazerTarefa', () => {
  it('permite no mesmo dia e até o domingo da semana do prazo', () => {
    expect(podeDesfazerTarefa('2026-12-02', '2026-12-02')).toBe(true);
    expect(podeDesfazerTarefa('2026-12-02', '2026-12-06')).toBe(true);
  });

  it('bloqueia a partir da segunda-feira seguinte', () => {
    expect(podeDesfazerTarefa('2026-12-02', '2026-12-07')).toBe(false);
    expect(podeDesfazerTarefa('2026-12-06', '2026-12-07')).toBe(false);
  });

  it('permite antes da semana do prazo', () => {
    expect(podeDesfazerTarefa('2026-12-09', '2026-12-02')).toBe(true);
  });

  it('funciona na virada do ano', () => {
    expect(podeDesfazerTarefa('2026-12-30', '2027-01-03')).toBe(true);
    expect(podeDesfazerTarefa('2026-12-30', '2027-01-04')).toBe(false);
  });
});
