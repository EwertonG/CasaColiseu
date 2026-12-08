import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import {
  hojeSaoPaulo,
  podeDesfazerTarefa,
  segundaDaSemana,
  somarDias,
  type Tarefa,
} from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader, IconButton, Modal } from '../../components/ui';
import { iconesAcao } from '../../lib/icones';
import { diaMes, rotuloPrazo } from '../../lib/datas';
import { useSessao } from '../auth/useSessao';
import { useMarcarTarefa, useRodizio, useTarefasDaSemana } from './api';
import { FormRodizio } from './FormRodizio';
import { CardTrocas } from './CardTrocas';
import { FormTarefa } from './FormTarefa';

type ModalTarefa = { tarefa?: Tarefa } | null;

export function TarefasPage() {
  const { usuario, ehAdmin } = useSessao();
  const estaSemana = segundaDaSemana(hojeSaoPaulo());
  const [semana, setSemana] = useState(estaSemana);
  const { data, isPending, error, refetch } = useTarefasDaSemana(semana);
  const [modal, setModal] = useState<ModalTarefa>(null);
  const [rodizioAberto, setRodizioAberto] = useState(false);
  const rodizio = useRodizio(ehAdmin);
  const editar = ehAdmin ? (tarefa: Tarefa) => setModal({ tarefa }) : undefined;

  const tarefas = data?.tarefas ?? [];
  const minhas = pendentesPrimeiro(tarefas.filter((t) => t.responsavel.id === usuario?.id));
  const minhasPendentes = minhas.filter((t) => t.status === 'PENDENTE');
  const dosOutros = tarefas.filter((t) => t.responsavel.id !== usuario?.id);
  const feitas = tarefas.filter((t) => t.status === 'FEITA').length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-sans text-3xl font-semibold">Tarefas</h1>
          <p className="mt-1 text-texto-suave">
            {data ? resumoSemana(feitas, tarefas.length) : 'Tarefas da casa desta semana.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NavegarSemana semana={semana} estaSemana={estaSemana} aoMudar={setSemana} />
          {ehAdmin && (
            <Button variante="secundario" onClick={() => setRodizioAberto(true)}>
              Rodízio
            </Button>
          )}
          {ehAdmin && <Button onClick={() => setModal({})}>Nova tarefa</Button>}
        </div>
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
                <MinhaTarefa
                  key={tarefa.id}
                  tarefa={tarefa}
                  podeDesfazer={ehAdmin || podeDesfazerTarefa(tarefa.prazo)}
                  aoEditar={editar}
                />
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

      <Card>
        <CardHeader
          titulo="Tarefas dos outros moradores"
          lateral={ehAdmin ? 'Você edita como administrador' : undefined}
        />
        {!isPending && dosOutros.length === 0 ? (
          <p className="border-t border-borda py-4 text-texto-suave">
            Nenhuma tarefa dos outros moradores nesta semana.
          </p>
        ) : (
          <ul className="divide-y divide-borda border-t border-borda">
            {dosOutros.map((tarefa) => (
              <TarefaDeOutro key={tarefa.id} tarefa={tarefa} aoEditar={editar} />
            ))}
          </ul>
        )}
      </Card>

      {usuario && <CardTrocas tarefas={tarefas} usuarioId={usuario.id} />}

      <Modal
        aberto={rodizioAberto}
        aoFechar={() => setRodizioAberto(false)}
        titulo="Rodízio de tarefas"
      >
        {rodizioAberto && rodizio.data && (
          <FormRodizio config={rodizio.data} aoConcluir={() => setRodizioAberto(false)} />
        )}
      </Modal>

      <Modal
        aberto={modal !== null}
        aoFechar={() => setModal(null)}
        titulo={modal?.tarefa ? 'Editar tarefa' : 'Nova tarefa'}
      >
        {modal && (
          <FormTarefa
            key={modal.tarefa?.id ?? 'nova'}
            tarefa={modal.tarefa}
            aoConcluir={(prazo) => {
              if (prazo) setSemana(segundaDaSemana(prazo));
              setModal(null);
            }}
          />
        )}
      </Modal>
    </div>
  );
}

type NavegarSemanaProps = {
  semana: string;
  estaSemana: string;
  aoMudar: (semana: string) => void;
};

function NavegarSemana({ semana, estaSemana, aoMudar }: NavegarSemanaProps) {
  const { abrir: Proxima } = iconesAcao;
  return (
    <>
      {semana !== estaSemana && (
        <Button variante="link" tamanho="sm" onClick={() => aoMudar(estaSemana)}>
          Esta semana
        </Button>
      )}
      <IconButton rotulo="Semana anterior" onClick={() => aoMudar(somarDias(semana, -7))}>
        <ChevronLeft />
      </IconButton>
      <IconButton rotulo="Próxima semana" onClick={() => aoMudar(somarDias(semana, 7))}>
        <Proxima />
      </IconButton>
    </>
  );
}

function BotaoEditar({ tarefa, aoEditar }: { tarefa: Tarefa; aoEditar: (t: Tarefa) => void }) {
  const { editar: Editar } = iconesAcao;
  return (
    <IconButton rotulo={`Editar "${tarefa.titulo}"`} onClick={() => aoEditar(tarefa)}>
      <Editar />
    </IconButton>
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

function resumoSemana(feitas: number, total: number) {
  if (total === 0) return 'Nenhuma tarefa nesta semana.';
  const pendentes = total - feitas;
  const tarefas = total === 1 ? 'tarefa da semana feita' : 'tarefas da semana feitas';
  return `${feitas} de ${total} ${tarefas}, ${pendentes} ${pendentes === 1 ? 'pendente' : 'pendentes'}.`;
}

function pendentesPrimeiro(lista: Tarefa[]) {
  return [...lista].sort((a, b) => Number(a.status === 'FEITA') - Number(b.status === 'FEITA'));
}

function BadgeStatus({ tarefa }: { tarefa: Tarefa }) {
  if (tarefa.status === 'FEITA') return <Badge tom="sucesso">Feita</Badge>;
  if (tarefa.prazo < hojeSaoPaulo()) return <Badge tom="perigo">Atrasada</Badge>;
  return <Badge tom="aviso">Pendente</Badge>;
}

type AcaoStatusProps = { tarefa: Tarefa; podeDesfazer: boolean; escuro?: boolean };

function AcaoStatus({ tarefa, podeDesfazer, escuro }: AcaoStatusProps) {
  const marcar = useMarcarTarefa();
  const { concluir: Concluir, desfazer: Desfazer } = iconesAcao;

  if (tarefa.status === 'FEITA') {
    if (!podeDesfazer) return null;
    return (
      <IconButton
        rotulo={`Desfazer "${tarefa.titulo}"`}
        disabled={marcar.isPending}
        onClick={() => marcar.mutate({ id: tarefa.id, feita: false })}
      >
        <Desfazer />
      </IconButton>
    );
  }

  return (
    <IconButton
      rotulo={`Concluir "${tarefa.titulo}"`}
      variante={escuro ? 'escuro' : 'contorno'}
      disabled={marcar.isPending}
      onClick={() => marcar.mutate({ id: tarefa.id, feita: true })}
    >
      <Concluir />
    </IconButton>
  );
}

type MinhaTarefaProps = {
  tarefa: Tarefa;
  podeDesfazer: boolean;
  aoEditar?: (t: Tarefa) => void;
};

function MinhaTarefa({ tarefa, podeDesfazer, aoEditar }: MinhaTarefaProps) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="text-[15px] font-medium">
          {tarefa.titulo}
          {tarefa.rodizio && (
            <span className="ml-2" title="Tarefa do rodízio" aria-label="Rodízio">
              🔁
            </span>
          )}
        </p>
        <p className="text-sm text-texto-suave">Até {rotuloPrazo(tarefa.prazo)}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <BadgeStatus tarefa={tarefa} />
        {aoEditar && <BotaoEditar tarefa={tarefa} aoEditar={aoEditar} />}
        <AcaoStatus tarefa={tarefa} podeDesfazer={podeDesfazer} escuro />
      </div>
    </li>
  );
}

function TarefaDeOutro({ tarefa, aoEditar }: { tarefa: Tarefa; aoEditar?: (t: Tarefa) => void }) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="text-[15px] font-medium">
          {tarefa.titulo}
          {tarefa.rodizio && (
            <span className="ml-2" title="Tarefa do rodízio" aria-label="Rodízio">
              🔁
            </span>
          )}
        </p>
        <p className="text-sm text-texto-suave">
          {tarefa.responsavel.nome} · até {diaMes(tarefa.prazo)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <BadgeStatus tarefa={tarefa} />
        {aoEditar && (
          <>
            <BotaoEditar tarefa={tarefa} aoEditar={aoEditar} />
            <AcaoStatus tarefa={tarefa} podeDesfazer />
          </>
        )}
      </div>
    </li>
  );
}
