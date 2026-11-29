import { useState } from 'react';
import { hojeIso, inicioDaSemana, type Tarefa } from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader, IconButton } from '../../components/ui';
import { iconesAcao } from '../../lib/icones';
import { rotuloPrazo } from '../../lib/datas';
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
    </div>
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
