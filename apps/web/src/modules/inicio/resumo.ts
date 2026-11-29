import type {
  EscalaSemana,
  FechamentoDoMes,
  Notinha,
  PedidoTroca,
  Tarefa,
} from '@casacoliseu/shared';
import { nomeDoDia } from '../../lib/datas';

const formatoData = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export type DadosResumo = {
  nome: string;
  usuarioId: string;
  hoje: string;
  agora?: Date;
  tarefas?: Tarefa[];
  escala?: EscalaSemana;
  trocasRecebidas?: PedidoTroca[];
  fechamento?: FechamentoDoMes;
  notinhasAguardando?: Notinha[];
};

export type ResumoInicio = {
  titulo: string;
  subtitulo: string;
  totalPendencias: number;
};

function plural(n: number, singular: string, pluralTexto: string) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

function comPreposicaoDia(iso: string) {
  const nome = nomeDoDia(iso);
  const artigo = nome === 'sábado' || nome === 'domingo' ? 'no' : 'na';
  return `${artigo} ${nome}`;
}

function listarDias(itens: string[]) {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

export function montarResumoInicio({
  nome,
  usuarioId,
  hoje,
  agora = new Date(),
  tarefas = [],
  escala,
  trocasRecebidas = [],
  fechamento,
  notinhasAguardando = [],
}: DadosResumo): ResumoInicio {
  const primeiroNome = nome.trim().split(/\s+/)[0] || nome;

  const minhasTarefas = tarefas.filter(
    (t) => t.status === 'PENDENTE' && t.responsavel.id === usuarioId,
  );
  const vencemHoje = minhasTarefas.filter((t) => t.prazo === hoje).length;
  const atrasadas = minhasTarefas.filter((t) => t.prazo < hoje).length;

  const trocasPendentes = trocasRecebidas.filter((p) => p.status === 'PENDENTE').length;

  const meuFechamento = fechamento?.resultado.moradores.find((m) => m.moradorId === usuarioId);
  const acertado = Boolean(fechamento?.acertados.includes(usuarioId));
  const contaAPagar = Boolean(meuFechamento && meuFechamento.saldo > 0 && !acertado);

  const temNotinhas = notinhasAguardando.length > 0 ? 1 : 0;
  const totalPendencias =
    minhasTarefas.length + trocasPendentes + (contaAPagar ? 1 : 0) + temNotinhas;

  const meusDias = escala?.dias.filter((d) => d.moradores.some((m) => m.id === usuarioId)) ?? [];
  const lavaHoje = meusDias.some((d) => d.data === hoje);

  let frase: string;
  if (vencemHoje > 0) {
    frase = vencemHoje === 1 ? 'Uma tarefa vence hoje.' : `${vencemHoje} tarefas vencem hoje.`;
  } else if (atrasadas > 0) {
    frase = `Você tem ${plural(atrasadas, 'tarefa atrasada', 'tarefas atrasadas')}.`;
  } else if (lavaHoje) {
    frase = 'Hoje é seu dia de lavar roupa.';
  } else if (totalPendencias === 0) {
    frase = 'Tudo em dia por aqui.';
  } else {
    frase = `Você tem ${plural(totalPendencias, 'pendência', 'pendências')}.`;
  }

  const dataFormatada = formatoData.format(agora);
  const dataCapitalizada = dataFormatada.charAt(0).toUpperCase() + dataFormatada.slice(1);

  let textoMaquina: string;
  if (lavaHoje) {
    textoMaquina = 'e lava roupa hoje.';
  } else if (meusDias.length === 0) {
    textoMaquina = 'e não lava roupa esta semana.';
  } else {
    textoMaquina = `e lava roupa ${listarDias(meusDias.map((d) => comPreposicaoDia(d.data)))}.`;
  }

  return {
    titulo: `Olá, ${primeiroNome}. ${frase}`,
    subtitulo: `${dataCapitalizada} · você tem ${plural(totalPendencias, 'pendência', 'pendências')} ${textoMaquina}`,
    totalPendencias,
  };
}
