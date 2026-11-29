import { useState } from 'react';
import { hojeIso, inicioDaSemana, type Tarefa } from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader, IconButton } from '../../components/ui';
import { iconesAcao } from '../../lib/icones';
import { diaMes, rotuloPrazo } from '../../lib/datas';
import { useSessao } from '../auth/useSessao';
import { useMarcarTarefa, useTarefasDaSemana } from './api';

export function TarefasPage() {
  const { usuario } = useSessao();
  const [semana] = useState(() => inicioDaSemana(hojeIso()));
  const { data, isPending, error, refetch } = useTarefasDaSemana(semana);

  const tarefas = data?.tarefas ?? [];
  const minhas = pendentesPrimeiro(tarefas.filter((t) => t.responsavel.id === usuario?.id));
  const minhasPendentes = minhas.filter((t) => t.status === 'PENDENTE');
  const feitas = tarefas.filter((t) => t.status === 'FEITA').length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-sans text-3xl font-semibold">Tarefas</h1>
        <p className="mt-1 text-texto-suave">
          {data
            ? `${feitas} de ${tarefas.length} tarefas da semana feitas, ${tarefas.length - feitas} pendentes.`
            : 'Tarefas da casa desta semana.'}
        </p>
      </header>

      {error && (
        <div className="flex items-center gap-3 text-perigo">
          <p>{error.message}</p>
          <Button variante="secundario" tamanho="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader
            titulo={`Minhas tarefas (${minhasPendentes.length} ${minhasPendentes.length === 1 ? 'pendente' : 'pendentes'})`}
          />
          {isPending ? (
            <p className="py-4 text-texto-suave">Carregando...</p>
          ) : minhas.length === 0 ? (
            <p className="border-t border-borda py-4 text-texto-suave">
              Nenhuma tarefa sua nesta semana.
            </p>
          ) : (
            <ul className="divide-y divide-borda border-t border-borda">
              {minhas.map((tarefa) => (
                <MinhaTarefa key={tarefa.id} tarefa={tarefa} />
              ))}
            </ul>
          )}
        </Card>

        <Andamento
          feitas={feitas}
          total={tarefas.length}
          periodo={data ? `${diaMes(data.inicio)} a ${diaMes(data.fim)}` : undefined}
        />
      </div>
    </div>
  );
}

type AndamentoProps = { feitas: number; total: number; periodo?: string };

function Andamento({ feitas, total, periodo }: AndamentoProps) {
  const pendentes = total - feitas;
  const porcentagem = total === 0 ? 0 : Math.round((feitas / total) * 100);

  return (
    <Card>
      <CardHeader titulo="Andamento da semana" lateral={periodo} />
      <p className="flex items-baseline gap-2">
        <span className="text-4xl">{feitas}</span>
        <span className="text-texto-suave">de {total} feitas</span>
      </p>
      <div
        role="progressbar"
        aria-label="Tarefas feitas na semana"
        aria-valuenow={porcentagem}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-4 h-2 overflow-hidden rounded-full bg-creme-escuro"
      >
        <div
          className="h-full rounded-full bg-amarelo-escuro transition-all"
          style={{ width: `${porcentagem}%` }}
        />
      </div>
      <p className="mt-4 text-sm text-texto-suave">
        {total === 0
          ? 'Nenhuma tarefa nesta semana.'
          : pendentes === 0
            ? 'Todas as tarefas da semana foram feitas.'
            : `${pendentes} ${pendentes === 1 ? 'tarefa ainda pendente' : 'tarefas ainda pendentes'}.`}
      </p>
    </Card>
  );
}

function pendentesPrimeiro(lista: Tarefa[]) {
  return [...lista].sort((a, b) => Number(a.status === 'FEITA') - Number(b.status === 'FEITA'));
}

function BadgeStatus({ tarefa }: { tarefa: Tarefa }) {
  if (tarefa.status === 'FEITA') return <Badge tom="sucesso">Feita</Badge>;
  if (tarefa.prazo < hojeIso()) return <Badge tom="perigo">Atrasada</Badge>;
  return <Badge tom="aviso">Pendente</Badge>;
}

function MinhaTarefa({ tarefa }: { tarefa: Tarefa }) {
  const marcar = useMarcarTarefa();
  const { concluir: Concluir } = iconesAcao;

  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="text-[15px] font-medium">{tarefa.titulo}</p>
        <p className="text-sm text-texto-suave">Até {rotuloPrazo(tarefa.prazo)}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <BadgeStatus tarefa={tarefa} />
        {tarefa.status === 'PENDENTE' && (
          <IconButton
            rotulo={`Concluir "${tarefa.titulo}"`}
            variante="escuro"
            disabled={marcar.isPending}
            onClick={() => marcar.mutate({ id: tarefa.id, feita: true })}
          >
            <Concluir />
          </IconButton>
        )}
      </div>
    </li>
  );
}
