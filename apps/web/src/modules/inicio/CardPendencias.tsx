import { useNavigate } from 'react-router';
import type { FechamentoDoMes, Notinha, PedidoTroca, Tarefa } from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader, IconButton } from '../../components/ui';
import { diaMes, nomeDoDia } from '../../lib/datas';
import { reais } from '../../lib/dinheiro';
import { iconesAcao } from '../../lib/icones';
import { nomeDoMes, type AnoMes } from '../../lib/meses';
import { useMarcarTarefa } from '../tarefas/api';

type CardPendenciasProps = {
  usuarioId: string;
  ehAdmin: boolean;
  hoje: string;
  mes: AnoMes;
  tarefas: Tarefa[];
  trocasRecebidas: PedidoTroca[];
  fechamento?: FechamentoDoMes;
  notinhasAguardando: Notinha[];
  carregando: boolean;
  erro?: Error | null;
  aoTentarDeNovo: () => void;
};

function plural(n: number, singular: string, pluralTexto: string) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

export function CardPendencias({
  usuarioId,
  ehAdmin,
  hoje,
  mes,
  tarefas,
  trocasRecebidas,
  fechamento,
  notinhasAguardando,
  carregando,
  erro,
  aoTentarDeNovo,
}: CardPendenciasProps) {
  const navigate = useNavigate();
  const marcarTarefa = useMarcarTarefa();
  const { concluir: Concluir, abrir: Abrir } = iconesAcao;

  const minhasTarefas = tarefas.filter(
    (t) => t.status === 'PENDENTE' && t.responsavel.id === usuarioId,
  );
  const trocas = trocasRecebidas.filter((p) => p.status === 'PENDENTE');

  const meuFechamento = fechamento?.resultado.moradores.find((m) => m.moradorId === usuarioId);
  const acertado = Boolean(fechamento?.acertados.includes(usuarioId));
  const contaAPagar = meuFechamento && meuFechamento.saldo > 0 && !acertado ? meuFechamento : null;

  const total =
    minhasTarefas.length +
    trocas.length +
    (contaAPagar ? 1 : 0) +
    (notinhasAguardando.length > 0 ? 1 : 0);

  const nomeMes = nomeDoMes(mes.mes);

  return (
    <Card>
      <CardHeader titulo="Suas pendências" lateral={`${total} em aberto`} />

      {carregando ? (
        <p className="py-4 text-texto-suave">Carregando...</p>
      ) : erro ? (
        <div className="flex flex-wrap items-center gap-3 py-4 text-perigo">
          <p>{erro.message}</p>
          <Button variante="secundario" tamanho="sm" onClick={aoTentarDeNovo}>
            Tentar de novo
          </Button>
        </div>
      ) : total === 0 ? (
        <p className="py-4 text-texto-suave">Nenhuma pendência. Tudo em dia!</p>
      ) : (
        <ul className="divide-y divide-borda border-t border-borda">
          {minhasTarefas.map((tarefa) => {
            const venceHoje = tarefa.prazo === hoje;
            const atrasada = tarefa.prazo < hoje;
            const rotuloEtiqueta = venceHoje
              ? 'Vence hoje'
              : atrasada
                ? 'Atrasada'
                : `Até ${diaMes(tarefa.prazo)}`;
            const tom = venceHoje || atrasada ? 'perigo' : 'neutro';

            return (
              <li key={tarefa.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium">{tarefa.titulo}</p>
                  <p className="text-sm text-texto-suave">Tarefa da casa</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Badge tom={tom}>{rotuloEtiqueta}</Badge>
                  <IconButton
                    rotulo={`Concluir "${tarefa.titulo}"`}
                    disabled={marcarTarefa.isPending && marcarTarefa.variables?.id === tarefa.id}
                    onClick={() => marcarTarefa.mutate({ id: tarefa.id, feita: true })}
                  >
                    <Concluir />
                  </IconButton>
                </div>
              </li>
            );
          })}

          {trocas.map((pedido) => (
            <li key={pedido.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium">
                  {pedido.solicitante.nome} quer trocar o dia dele
                </p>
                <p className="text-sm text-texto-suave">
                  {nomeDoDia(pedido.diaSolicitante)}, {diaMes(pedido.diaSolicitante)}, pelo seu dia,{' '}
                  {nomeDoDia(pedido.diaDestinatario)}, {diaMes(pedido.diaDestinatario)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <Badge tom="aviso">Troca</Badge>
                <IconButton
                  rotulo={`Ver pedido de troca de ${pedido.solicitante.nome}`}
                  onClick={() => navigate('/maquina')}
                >
                  <Abrir />
                </IconButton>
              </div>
            </li>
          ))}

          {contaAPagar && (
            <li className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium">Pagar o fechamento de {nomeMes}</p>
                <p className="text-sm text-texto-suave">
                  Débito {reais(contaAPagar.debito)} · você já pagou {reais(contaAPagar.credito)} em
                  gastos
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <Badge>A pagar {reais(contaAPagar.saldo)}</Badge>
                <IconButton
                  rotulo={`Abrir fechamento de ${nomeMes}`}
                  onClick={() => navigate(`/contas/${mes.ano}/${mes.mes}`)}
                >
                  <Abrir />
                </IconButton>
              </div>
            </li>
          )}

          {notinhasAguardando.length > 0 && (
            <li className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium">
                  {ehAdmin
                    ? `${plural(notinhasAguardando.length, 'gasto', 'gastos')} aguardando sua aprovação`
                    : `${plural(notinhasAguardando.length, 'gasto seu', 'gastos seus')} aguardando aprovação`}
                </p>
                <p className="text-sm text-texto-suave">Contas da casa</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <Badge tom="aviso">Aguardando</Badge>
                <IconButton rotulo="Ir para Contas" onClick={() => navigate('/contas')}>
                  <Abrir />
                </IconButton>
              </div>
            </li>
          )}
        </ul>
      )}

      <Button variante="link" className="mt-4" onClick={() => navigate('/tarefas')}>
        Ver todas as tarefas
      </Button>
    </Card>
  );
}
