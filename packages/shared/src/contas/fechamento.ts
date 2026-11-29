import { dividirEmCotas } from './dividir';

export const TIPOS_CONTA_FIXA = ['ALUGUEL', 'LUZ', 'AGUA', 'INTERNET', 'CAIXINHA'] as const;
export type TipoContaFixa = (typeof TIPOS_CONTA_FIXA)[number];

export const NOMES_CONTA_FIXA: Record<TipoContaFixa, string> = {
  ALUGUEL: 'Aluguel',
  LUZ: 'Luz',
  AGUA: 'Água',
  INTERNET: 'Internet',
  CAIXINHA: 'Caixinha',
};

export type ParticipacaoContaFixa = { moradorId: string; valorFixo?: number | null };

export type ContaFixaEntrada = {
  tipo: TipoContaFixa;
  valor: number;
  participantes: ParticipacaoContaFixa[];
};

export type PagadorNotinha = { tipo: 'MORADOR'; moradorId: string } | { tipo: 'CAIXINHA' };

export type NotinhaEntrada = {
  id: string;
  descricao: string;
  valor: number;
  pagador: PagadorNotinha;
  participantes: { moradorId: string; cotas: number }[];
  convidados: number;
  observacaoConvidados?: string | null;
};

export type EntradaFechamento = {
  moradores: string[];
  contasFixas: ContaFixaEntrada[];
  notinhas: NotinhaEntrada[];
};

export type ResultadoMorador = {
  moradorId: string;
  contasFixas: Record<TipoContaFixa, number>;
  totalContasFixas: number;
  notinhas: number;
  debito: number;
  credito: number;
  saldo: number;
};

export type ResultadoNotinha = {
  id: string;
  descricao: string;
  valor: number;
  pagador: PagadorNotinha;
  partes: { moradorId: string; valor: number }[];
  convidados: number;
  observacaoConvidados: string | null;
};

export type ResultadoFechamento = {
  moradores: ResultadoMorador[];
  notinhas: ResultadoNotinha[];
  aReceberConvidados: number;
  caixinha: { contribuicao: number; gastos: number; reembolsos: number; saldoDoMes: number };
  totais: {
    contasFixas: number;
    notinhas: number;
    debito: number;
    credito: number;
    saldo: number;
  };
};

export class ErroFechamento extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErroFechamento';
  }
}

function centavosValidos(valor: number, oQue: string) {
  if (!Number.isInteger(valor) || valor < 0) {
    throw new ErroFechamento(`${oQue}: o valor precisa ser um número inteiro de centavos.`);
  }
}

function contaVazia(): Record<TipoContaFixa, number> {
  return { ALUGUEL: 0, LUZ: 0, AGUA: 0, INTERNET: 0, CAIXINHA: 0 };
}

export function calcularFechamento({
  moradores,
  contasFixas,
  notinhas,
}: EntradaFechamento): ResultadoFechamento {
  const posicao = new Map(moradores.map((id, indice) => [id, indice]));
  if (posicao.size !== moradores.length) {
    throw new ErroFechamento('Há moradores repetidos no fechamento.');
  }

  const resultado = new Map<string, ResultadoMorador>(
    moradores.map((moradorId) => [
      moradorId,
      {
        moradorId,
        contasFixas: contaVazia(),
        totalContasFixas: 0,
        notinhas: 0,
        debito: 0,
        credito: 0,
        saldo: 0,
      },
    ]),
  );

  function emOrdem<T extends { moradorId: string }>(lista: T[], oQue: string): T[] {
    const vistos = new Set<string>();
    for (const { moradorId } of lista) {
      if (!posicao.has(moradorId)) {
        throw new ErroFechamento(`${oQue}: participante que não está entre os moradores do mês.`);
      }
      if (vistos.has(moradorId)) {
        throw new ErroFechamento(`${oQue}: o mesmo morador aparece duas vezes.`);
      }
      vistos.add(moradorId);
    }
    return [...lista].sort((a, b) => posicao.get(a.moradorId)! - posicao.get(b.moradorId)!);
  }

  const tiposVistos = new Set<TipoContaFixa>();
  for (const conta of contasFixas) {
    const nome = NOMES_CONTA_FIXA[conta.tipo];
    if (tiposVistos.has(conta.tipo)) throw new ErroFechamento(`${nome} aparece duas vezes.`);
    tiposVistos.add(conta.tipo);
    centavosValidos(conta.valor, nome);

    const participantes = emOrdem(conta.participantes, nome);
    const fixos = participantes.filter((p) => p.valorFixo != null);
    const divididos = participantes.filter((p) => p.valorFixo == null);
    fixos.forEach((p) => centavosValidos(p.valorFixo!, `${nome} (valor fixo)`));

    const somaFixos = fixos.reduce((soma, p) => soma + p.valorFixo!, 0);
    const resto = conta.valor - somaFixos;
    if (resto < 0) {
      throw new ErroFechamento(`${nome}: os valores fixos passam do valor da conta.`);
    }
    if (resto > 0 && divididos.length === 0) {
      throw new ErroFechamento(`${nome}: escolha quem divide o valor da conta.`);
    }

    const partes = dividirEmCotas(
      resto,
      divididos.map(() => 1),
    );
    const cobrancas = [
      ...fixos.map((p) => ({ moradorId: p.moradorId, valor: p.valorFixo! })),
      ...divididos.map((p, i) => ({ moradorId: p.moradorId, valor: partes[i] })),
    ];
    for (const { moradorId, valor } of cobrancas) {
      resultado.get(moradorId)!.contasFixas[conta.tipo] += valor;
    }
  }

  let aReceberConvidados = 0;
  const caixinha = { contribuicao: 0, gastos: 0, reembolsos: 0, saldoDoMes: 0 };
  caixinha.contribuicao = contasFixas.find((c) => c.tipo === 'CAIXINHA')?.valor ?? 0;

  const resultadoNotinhas: ResultadoNotinha[] = notinhas.map((notinha) => {
    const oQue = `Gasto "${notinha.descricao}"`;
    centavosValidos(notinha.valor, oQue);
    if (!Number.isInteger(notinha.convidados) || notinha.convidados < 0) {
      throw new ErroFechamento(`${oQue}: quantidade de convidados inválida.`);
    }
    if (notinha.pagador.tipo === 'MORADOR' && !posicao.has(notinha.pagador.moradorId)) {
      throw new ErroFechamento(`${oQue}: quem pagou não está entre os moradores do mês.`);
    }

    const participantes = emOrdem(notinha.participantes, oQue);
    if (participantes.some((p) => !Number.isInteger(p.cotas) || p.cotas < 1)) {
      throw new ErroFechamento(`${oQue}: cada participante precisa de pelo menos 1 cota.`);
    }

    const semDivisao = participantes.length === 0 && notinha.convidados === 0;
    if (semDivisao && notinha.pagador.tipo === 'MORADOR') {
      throw new ErroFechamento(`${oQue}: escolha quem participa da divisão.`);
    }

    const pesos = [...participantes.map((p) => p.cotas), notinha.convidados];
    const valores = semDivisao ? [0] : dividirEmCotas(notinha.valor, pesos);
    const parteConvidados = valores.at(-1)!;
    const partes = participantes.map((p, i) => ({ moradorId: p.moradorId, valor: valores[i] }));

    for (const parte of partes) resultado.get(parte.moradorId)!.notinhas += parte.valor;
    aReceberConvidados += parteConvidados;

    if (notinha.pagador.tipo === 'MORADOR') {
      resultado.get(notinha.pagador.moradorId)!.credito += notinha.valor;
    } else {
      caixinha.gastos += notinha.valor;
      caixinha.reembolsos += partes.reduce((soma, p) => soma + p.valor, 0);
    }

    return {
      id: notinha.id,
      descricao: notinha.descricao,
      valor: notinha.valor,
      pagador: notinha.pagador,
      partes,
      convidados: parteConvidados,
      observacaoConvidados: notinha.observacaoConvidados?.trim() || null,
    };
  });

  caixinha.saldoDoMes = caixinha.contribuicao + caixinha.reembolsos - caixinha.gastos;

  const listaMoradores = moradores.map((id) => {
    const morador = resultado.get(id)!;
    morador.totalContasFixas = Object.values(morador.contasFixas).reduce((s, v) => s + v, 0);
    morador.debito = morador.totalContasFixas + morador.notinhas;
    morador.saldo = morador.debito - morador.credito;
    return morador;
  });

  const somar = (campo: 'totalContasFixas' | 'notinhas' | 'debito' | 'credito' | 'saldo') =>
    listaMoradores.reduce((soma, m) => soma + m[campo], 0);

  return {
    moradores: listaMoradores,
    notinhas: resultadoNotinhas,
    aReceberConvidados,
    caixinha,
    totais: {
      contasFixas: somar('totalContasFixas'),
      notinhas: somar('notinhas'),
      debito: somar('debito'),
      credito: somar('credito'),
      saldo: somar('saldo'),
    },
  };
}
