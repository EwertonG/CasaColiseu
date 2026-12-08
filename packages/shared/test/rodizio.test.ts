import { describe, expect, it } from 'vitest';
import { atribuirRodizio, gerarSemanaRodizio, semanasEntre } from '../src/rodizio';

const tarefas = ['Banheiro', 'Sala', 'Cozinha', 'Quintal'].map((titulo) => ({
  titulo,
  diasSemana: [3],
}));
const quatro = ['bruno', 'thiago', 'davi', 'lucas'];

const quem = (k: number, t = tarefas, m = quatro) =>
  atribuirRodizio({ tarefas: t, moradores: m, indiceSemana: k }).map((a) => a.moradorId);

describe('atribuirRodizio', () => {
  it('na primeira semana segue a ordem dos moradores', () => {
    expect(quem(0)).toEqual(['bruno', 'thiago', 'davi', 'lucas']);
  });

  it('a cada semana todos andam uma casa', () => {
    expect(quem(1)).toEqual(['lucas', 'bruno', 'thiago', 'davi']);
    expect(quem(2)).toEqual(['davi', 'lucas', 'bruno', 'thiago']);
  });

  it('o ciclo recomeça depois de passar por todos', () => {
    expect(quem(4)).toEqual(quem(0));
  });

  it('em um ciclo, cada morador faz cada tarefa uma vez', () => {
    for (const morador of quatro) {
      const feitas = [0, 1, 2, 3].map((k) => quem(k).indexOf(morador));
      expect(new Set(feitas).size).toBe(4);
    }
  });

  it('com mais moradores que tarefas, as folgas giram', () => {
    const seis = [...quatro, 'pedro', 'vitor'];
    const folgas = new Map(seis.map((m) => [m, 0]));
    for (let k = 0; k < 6; k++) {
      const ocupados = new Set(quem(k, tarefas, seis));
      expect(ocupados.size).toBe(4);
      for (const m of seis) if (!ocupados.has(m)) folgas.set(m, folgas.get(m)! + 1);
    }
    expect(new Set(folgas.values())).toEqual(new Set([2]));
  });

  it('com mais tarefas que moradores, quem pega duas também gira', () => {
    const tres = ['bruno', 'thiago', 'davi'];
    const duplas = new Map(tres.map((m) => [m, 0]));
    for (let k = 0; k < 3; k++) {
      const lista = quem(k, tarefas, tres);
      for (const m of tres)
        if (lista.filter((x) => x === m).length === 2) duplas.set(m, duplas.get(m)! + 1);
    }
    expect([...duplas.values()]).toEqual([1, 1, 1]);
  });

  it('funciona com semanas anteriores à referência', () => {
    expect(quem(-1)).toEqual(quem(3));
  });

  it('sem moradores ou sem tarefas não gera nada', () => {
    expect(quem(0, tarefas, [])).toEqual([]);
    expect(quem(0, [], quatro)).toEqual([]);
  });
});

describe('gerarSemanaRodizio', () => {
  it('cria uma tarefa por dia marcado, com prazo no dia da semana', () => {
    const geradas = gerarSemanaRodizio({
      tarefas: [{ titulo: 'Lixo', diasSemana: [4, 1] }],
      moradores: ['bruno'],
      segunda: '2026-12-07',
      indiceSemana: 0,
    });
    expect(geradas).toEqual([
      { titulo: 'Lixo', prazo: '2026-12-07', moradorId: 'bruno' },
      { titulo: 'Lixo', prazo: '2026-12-10', moradorId: 'bruno' },
    ]);
  });
});

describe('semanasEntre', () => {
  it('conta semanas entre duas segundas, inclusive na virada do ano', () => {
    expect(semanasEntre('2026-12-07', '2026-12-07')).toBe(0);
    expect(semanasEntre('2026-12-07', '2026-12-14')).toBe(1);
    expect(semanasEntre('2026-12-28', '2027-01-11')).toBe(2);
    expect(semanasEntre('2026-12-14', '2026-12-07')).toBe(-1);
  });
});
