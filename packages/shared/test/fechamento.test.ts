import { describe, expect, it } from 'vitest';
import {
  calcularFechamento,
  ErroFechamento,
  type ContaFixaEntrada,
  type EntradaFechamento,
  type NotinhaEntrada,
} from '../src/contas/fechamento';
import { esperadoDaPlanilha, gastosDeAbril, moradoresDeAbril } from './abril';

const moradores = ['a', 'b', 'c', 'd'];

function gasto(dados: Partial<NotinhaEntrada> & Pick<NotinhaEntrada, 'valor'>): NotinhaEntrada {
  return {
    id: 'g1',
    descricao: 'Gasto',
    pagador: { tipo: 'MORADOR', moradorId: 'a' },
    participantes: [],
    convidados: 0,
    ...dados,
  };
}

function calcular(entrada: Partial<EntradaFechamento>) {
  return calcularFechamento({ moradores, contasFixas: [], notinhas: [], ...entrada });
}

const de = (resultado: ReturnType<typeof calcular>, id: string) =>
  resultado.moradores.find((m) => m.moradorId === id)!;

describe('contas fixas', () => {
  it('divide entre todos os participantes, centavo a centavo', () => {
    const r = calcular({
      contasFixas: [
        { tipo: 'LUZ', valor: 10001, participantes: moradores.map((moradorId) => ({ moradorId })) },
      ],
    });
    expect(r.moradores.map((m) => m.contasFixas.LUZ)).toEqual([2501, 2500, 2500, 2500]);
    expect(r.totais.contasFixas).toBe(10001);
  });

  it('cobra o valor fixo e divide o restante do aluguel entre os demais', () => {
    const r = calcular({
      contasFixas: [
        {
          tipo: 'ALUGUEL',
          valor: 100000,
          participantes: [
            { moradorId: 'a' },
            { moradorId: 'b' },
            { moradorId: 'c' },
            { moradorId: 'd', valorFixo: 20000 },
          ],
        },
      ],
    });
    expect(r.moradores.map((m) => m.contasFixas.ALUGUEL)).toEqual([26667, 26667, 26666, 20000]);
  });

  it('não cobra quem foi tirado da conta', () => {
    const r = calcular({
      contasFixas: [
        { tipo: 'INTERNET', valor: 9000, participantes: [{ moradorId: 'a' }, { moradorId: 'b' }] },
      ],
    });
    expect(de(r, 'c').contasFixas.INTERNET).toBe(0);
    expect(de(r, 'a').contasFixas.INTERNET).toBe(4500);
  });

  it('recusa conta sem ninguém para dividir, valor fixo acima do total e conta repetida', () => {
    const luz = (participantes: ContaFixaEntrada['participantes']): ContaFixaEntrada => ({
      tipo: 'LUZ',
      valor: 1000,
      participantes,
    });
    expect(() => calcular({ contasFixas: [luz([])] })).toThrow(ErroFechamento);
    expect(() => calcular({ contasFixas: [luz([{ moradorId: 'a', valorFixo: 1001 }])] })).toThrow(
      ErroFechamento,
    );
    expect(() => calcular({ contasFixas: [luz([{ moradorId: 'x' }])] })).toThrow(ErroFechamento);
    expect(() =>
      calcular({ contasFixas: [luz([{ moradorId: 'a' }]), luz([{ moradorId: 'b' }])] }),
    ).toThrow(ErroFechamento);
  });
});

describe('gastos (notinhas)', () => {
  it('quem pagou e também participa tem a própria parte descontada', () => {
    const r = calcular({
      notinhas: [
        gasto({
          valor: 9000,
          participantes: [
            { moradorId: 'a', cotas: 1 },
            { moradorId: 'b', cotas: 1 },
            { moradorId: 'c', cotas: 1 },
          ],
        }),
      ],
    });

    expect(de(r, 'a')).toMatchObject({ notinhas: 3000, credito: 9000, saldo: -6000 });
    expect(de(r, 'b')).toMatchObject({ notinhas: 3000, credito: 0, saldo: 3000 });
    expect(de(r, 'c').saldo).toBe(3000);
    expect(de(r, 'd').saldo).toBe(0);
    expect(r.totais.saldo).toBe(0);
  });

  it('quem pagou sem participar recebe o valor inteiro de volta', () => {
    const r = calcular({
      notinhas: [
        gasto({
          valor: 6000,
          participantes: [
            { moradorId: 'b', cotas: 1 },
            { moradorId: 'c', cotas: 1 },
          ],
        }),
      ],
    });
    expect(de(r, 'a')).toMatchObject({ notinhas: 0, credito: 6000, saldo: -6000 });
    expect(de(r, 'b').saldo).toBe(3000);
  });

  it('cotas em dobro e convidados de fora', () => {
    const r = calcular({
      notinhas: [
        gasto({
          valor: 1000,
          participantes: [
            { moradorId: 'a', cotas: 2 },
            { moradorId: 'b', cotas: 1 },
          ],
          convidados: 2,
          observacaoConvidados: '  Primo do A e uma amiga  ',
        }),
      ],
    });

    expect(de(r, 'a').notinhas).toBe(400);
    expect(de(r, 'b').notinhas).toBe(200);
    expect(r.aReceberConvidados).toBe(400);
    expect(r.notinhas[0]).toMatchObject({
      convidados: 400,
      observacaoConvidados: 'Primo do A e uma amiga',
    });
    expect(r.totais.notinhas + r.aReceberConvidados).toBe(1000);
  });

  it('gasto da caixinha dividido entre os moradores reembolsa a caixinha', () => {
    const r = calcular({
      contasFixas: [
        {
          tipo: 'CAIXINHA',
          valor: 8000,
          participantes: moradores.map((moradorId) => ({ moradorId })),
        },
      ],
      notinhas: [
        gasto({
          valor: 3000,
          pagador: { tipo: 'CAIXINHA' },
          participantes: moradores.slice(0, 3).map((moradorId) => ({ moradorId, cotas: 1 })),
        }),
      ],
    });

    expect(de(r, 'a').notinhas).toBe(1000);
    expect(r.totais.credito).toBe(0);
    expect(r.caixinha).toEqual({
      contribuicao: 8000,
      gastos: 3000,
      reembolsos: 3000,
      saldoDoMes: 8000,
    });
  });

  it('gasto da caixinha sem divisão só sai do saldo da caixinha', () => {
    const r = calcular({
      notinhas: [gasto({ valor: 2500, pagador: { tipo: 'CAIXINHA' } })],
    });

    expect(r.totais.debito).toBe(0);
    expect(r.caixinha).toEqual({ contribuicao: 0, gastos: 2500, reembolsos: 0, saldoDoMes: -2500 });
  });

  it('recusa gasto inválido', () => {
    const umParticipante = [{ moradorId: 'b', cotas: 1 }];
    expect(() => calcular({ notinhas: [gasto({ valor: 100 })] })).toThrow(ErroFechamento);
    expect(() =>
      calcular({ notinhas: [gasto({ valor: 10.5, participantes: umParticipante })] }),
    ).toThrow(ErroFechamento);
    expect(() =>
      calcular({
        notinhas: [gasto({ valor: 100, participantes: [{ moradorId: 'b', cotas: 0 }] })],
      }),
    ).toThrow(ErroFechamento);
    expect(() =>
      calcular({
        notinhas: [gasto({ valor: 100, participantes: [{ moradorId: 'inativo', cotas: 1 }] })],
      }),
    ).toThrow(ErroFechamento);
    expect(() =>
      calcular({
        notinhas: [
          gasto({
            valor: 100,
            pagador: { tipo: 'MORADOR', moradorId: 'inativo' },
            participantes: umParticipante,
          }),
        ],
      }),
    ).toThrow(ErroFechamento);
    expect(() =>
      calcular({
        notinhas: [gasto({ valor: 100, participantes: umParticipante, convidados: -1 })],
      }),
    ).toThrow(ErroFechamento);
  });

  it('o resultado não depende da ordem em que os participantes foram informados', () => {
    const participantes = [
      { moradorId: 'c', cotas: 1 },
      { moradorId: 'a', cotas: 1 },
      { moradorId: 'b', cotas: 1 },
    ];
    const r1 = calcular({ notinhas: [gasto({ valor: 1000, participantes })] });
    const r2 = calcular({
      notinhas: [gasto({ valor: 1000, participantes: [...participantes].reverse() })],
    });
    expect(r1.moradores).toEqual(r2.moradores);
    expect(de(r1, 'a').notinhas).toBe(334);
  });
});

describe('fechamento de abril/2026 (planilha real, anonimizada)', () => {
  const todos = moradoresDeAbril.map((moradorId) => ({ moradorId }));
  const semCalouro = todos.filter((p) => p.moradorId !== 'calouro');

  const r = calcularFechamento({
    moradores: moradoresDeAbril,
    contasFixas: [
      {
        tipo: 'ALUGUEL',
        valor: 310000,
        participantes: [...semCalouro, { moradorId: 'calouro', valorFixo: 20000 }],
      },
      { tipo: 'LUZ', valor: 53041, participantes: semCalouro },
      { tipo: 'AGUA', valor: 47060, participantes: todos },
      { tipo: 'CAIXINHA', valor: 40000, participantes: semCalouro },
      { tipo: 'INTERNET', valor: 13490, participantes: semCalouro },
    ],
    notinhas: gastosDeAbril,
  });

  it('contas fixas batem com a planilha e a água agora é cobrada de todos', () => {
    for (const m of r.moradores) {
      const calouro = m.moradorId === 'calouro';
      expect(m.contasFixas.ALUGUEL).toBe(calouro ? 20000 : 36250);
      expect(m.contasFixas.CAIXINHA).toBe(calouro ? 0 : 5000);
      expect(m.contasFixas.LUZ).toBeCloseTo(calouro ? 0 : 6630.125, -1);
      expect(m.contasFixas.INTERNET).toBeCloseTo(calouro ? 0 : 1686.25, -1);
      expect(m.contasFixas.AGUA).toBeCloseTo(47060 / 9, -1);
    }
    expect(r.totais.contasFixas).toBe(310000 + 53041 + 47060 + 40000 + 13490);
  });

  it('gastos e créditos de cada morador batem com a planilha (diferença só de arredondamento)', () => {
    for (const m of r.moradores) {
      const esperado = esperadoDaPlanilha[m.moradorId];
      const participacoes = gastosDeAbril.filter((g) =>
        g.participantes.some((p) => p.moradorId === m.moradorId),
      ).length;
      expect(Math.abs(m.notinhas - esperado.notinhas)).toBeLessThanOrEqual(participacoes);
      expect(m.credito).toBe(esperado.credito);
    }
  });

  it('nenhum centavo fica sem dono: moradores + convidados = total dos gastos', () => {
    const totalGastos = gastosDeAbril.reduce((s, g) => s + g.valor, 0);
    expect(totalGastos).toBe(261125);
    expect(r.totais.notinhas + r.aReceberConvidados).toBe(totalGastos);
    expect(r.aReceberConvidados).toBeCloseTo(39815 - 313, -1);
    for (const notinha of r.notinhas) {
      const cobrado = notinha.partes.reduce((s, p) => s + p.valor, 0) + notinha.convidados;
      expect(cobrado).toBe(notinha.valor);
    }
  });

  it('os totais da casa somam todas as pessoas', () => {
    expect(r.totais.debito).toBe(r.totais.contasFixas + r.totais.notinhas);
    expect(r.totais.saldo).toBe(r.totais.debito - r.totais.credito);
    for (const m of r.moradores) expect(m.saldo).toBe(m.debito - m.credito);
    expect(r.caixinha).toEqual({
      contribuicao: 40000,
      gastos: 72285,
      reembolsos: 72285,
      saldoDoMes: 40000,
    });
  });

  it('quem pagou mais do que deve fica com saldo a receber', () => {
    const m4 = r.moradores.find((m) => m.moradorId === 'm4')!;
    expect(m4.saldo).toBeLessThan(0);
    expect(m4.saldo).toBeCloseTo(-18668, -1);
  });
});
