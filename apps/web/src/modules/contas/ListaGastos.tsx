import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { Notinha } from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader, IconButton, Modal } from '../../components/ui';
import { reais } from '../../lib/dinheiro';
import { iconesAcao } from '../../lib/icones';
import { dataCurta } from '../../lib/meses';
import { useDecidirNotinha, useExcluirNotinha, useNotinhas } from './api';
import { FormGasto } from './FormGasto';

function resumo(n: Notinha, mostrarQuemEnviou: boolean) {
  const partes = [
    mostrarQuemEnviou ? `Enviado por ${n.enviadaPor.nome}` : null,
    dataCurta(n.data),
    n.pagaPelaCaixinha ? 'pago pela caixinha' : null,
    n.participantes.length > 0
      ? `dividido entre ${n.participantes
          .map((p) => (p.cotas > 1 ? `${p.nome} (×${p.cotas})` : p.nome))
          .join(', ')}`
      : null,
    n.convidados > 0 ? `${n.convidados} ${n.convidados === 1 ? 'convidado' : 'convidados'}` : null,
    n.parcelas > 1 ? `em ${n.parcelas} meses` : null,
  ];
  return partes.filter(Boolean).join(' · ');
}

const rotuloStatus = {
  AGUARDANDO: <Badge tom="aviso">Aguardando aprovação</Badge>,
  APROVADA: <Badge tom="sucesso">Aprovado</Badge>,
  RECUSADA: <Badge tom="perigo">Recusado</Badge>,
};

export function GastosAguardando() {
  const { data: notinhas = [], isPending } = useNotinhas('AGUARDANDO');
  const decidir = useDecidirNotinha();
  const [editando, setEditando] = useState<Notinha | null>(null);
  const { editar: Editar, concluir: Aprovar, recusar: Recusar } = iconesAcao;

  return (
    <Card>
      <CardHeader
        titulo="Gastos aguardando aprovação"
        lateral={`${notinhas.length} aguardando você`}
      />
      {isPending ? (
        <p className="border-t border-borda py-4 text-texto-suave">Carregando...</p>
      ) : notinhas.length === 0 ? (
        <p className="border-t border-borda py-4 text-texto-suave">Nenhum gasto para analisar.</p>
      ) : (
        <ul className="divide-y divide-borda border-t border-borda">
          {notinhas.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">
                  {n.descricao} · {reais(n.valor)}
                </p>
                <p className="text-sm text-texto-suave">{resumo(n, true)}</p>
                {n.observacaoConvidados && (
                  <p className="text-sm text-texto-suave">Convidados: {n.observacaoConvidados}</p>
                )}
              </div>
              <div className="flex gap-2">
                <IconButton rotulo={`Editar "${n.descricao}"`} onClick={() => setEditando(n)}>
                  <Editar />
                </IconButton>
                <IconButton
                  rotulo={`Aprovar "${n.descricao}"`}
                  variante="escuro"
                  disabled={decidir.isPending}
                  onClick={() => decidir.mutate({ id: n.id, decisao: 'aprovar' })}
                >
                  <Aprovar />
                </IconButton>
                <IconButton
                  rotulo={`Recusar "${n.descricao}"`}
                  disabled={decidir.isPending}
                  onClick={() => decidir.mutate({ id: n.id, decisao: 'recusar' })}
                >
                  <Recusar />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      {decidir.error && <p className="mt-3 text-sm text-perigo">{decidir.error.message}</p>}

      <Modal aberto={editando !== null} aoFechar={() => setEditando(null)} titulo="Revisar gasto">
        {editando && (
          <FormGasto key={editando.id} notinha={editando} aoConcluir={() => setEditando(null)} />
        )}
      </Modal>
    </Card>
  );
}

export function MeusGastos() {
  const { data: notinhas = [], isPending } = useNotinhas();
  const excluir = useExcluirNotinha();
  const [editando, setEditando] = useState<Notinha | null>(null);
  const [cancelando, setCancelando] = useState<Notinha | null>(null);
  const { editar: Editar } = iconesAcao;

  return (
    <Card>
      <CardHeader titulo="Meus gastos enviados" />
      {isPending ? (
        <p className="border-t border-borda py-4 text-texto-suave">Carregando...</p>
      ) : notinhas.length === 0 ? (
        <p className="border-t border-borda py-4 text-texto-suave">
          Você ainda não enviou nenhum gasto.
        </p>
      ) : (
        <ul className="divide-y divide-borda border-t border-borda">
          {notinhas.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">
                  {n.descricao} · {reais(n.valor)}
                </p>
                <p className="text-sm text-texto-suave">{resumo(n, false)}</p>
              </div>
              <div className="flex items-center gap-2">
                {rotuloStatus[n.status]}
                {n.status === 'AGUARDANDO' && (
                  <>
                    <IconButton rotulo={`Editar "${n.descricao}"`} onClick={() => setEditando(n)}>
                      <Editar />
                    </IconButton>
                    <IconButton
                      rotulo={`Cancelar "${n.descricao}"`}
                      variante="perigo"
                      onClick={() => setCancelando(n)}
                    >
                      <Trash2 />
                    </IconButton>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal aberto={editando !== null} aoFechar={() => setEditando(null)} titulo="Editar gasto">
        {editando && (
          <FormGasto key={editando.id} notinha={editando} aoConcluir={() => setEditando(null)} />
        )}
      </Modal>

      <Modal
        aberto={cancelando !== null}
        aoFechar={() => setCancelando(null)}
        titulo="Cancelar envio?"
      >
        {cancelando && (
          <div className="flex flex-col gap-4">
            <p className="text-[15px]">
              O gasto &quot;{cancelando.descricao}&quot; deixa de aguardar aprovação e é apagado.
            </p>
            {excluir.error && <p className="text-sm text-perigo">{excluir.error.message}</p>}
            <div className="flex justify-end gap-3">
              <Button variante="secundario" onClick={() => setCancelando(null)}>
                Voltar
              </Button>
              <Button
                variante="perigo"
                disabled={excluir.isPending}
                onClick={() =>
                  excluir.mutate(cancelando.id, { onSuccess: () => setCancelando(null) })
                }
              >
                Cancelar envio
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}
