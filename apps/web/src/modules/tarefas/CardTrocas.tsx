import { useState } from 'react';
import type { PedidoTrocaTarefa, Tarefa } from '@casacoliseu/shared';
import { Button, Card, CardHeader, IconButton, Select } from '../../components/ui';
import { diaMes } from '../../lib/datas';
import { iconesAcao } from '../../lib/icones';
import { useAcaoTroca, usePedirTroca, useTrocas } from './api';

type CardTrocasProps = { tarefas: Tarefa[]; usuarioId: string };

const descrever = (t: PedidoTrocaTarefa['tarefaSolicitante']) => `${t.titulo} (${diaMes(t.prazo)})`;

export function CardTrocas({ tarefas, usuarioId }: CardTrocasProps) {
  const { data } = useTrocas();
  const pedir = usePedirTroca();
  const acao = useAcaoTroca();
  const [minha, setMinha] = useState('');
  const [dele, setDele] = useState('');
  const { concluir: Aceitar, recusar: Recusar } = iconesAcao;

  const pendentes = tarefas.filter((t) => t.status === 'PENDENTE');
  const minhas = pendentes.filter((t) => t.responsavel.id === usuarioId);
  const dosOutros = pendentes.filter((t) => t.responsavel.id !== usuarioId);
  const recebidos = data?.recebidos ?? [];
  const enviados = data?.enviados ?? [];

  const enviar = () =>
    pedir.mutate(
      { minhaTarefaId: minha, tarefaDeleId: dele },
      {
        onSuccess: () => {
          setMinha('');
          setDele('');
        },
      },
    );

  return (
    <Card>
      <CardHeader
        titulo="Trocas de tarefa"
        lateral={recebidos.length > 0 ? `${recebidos.length} aguardando você` : undefined}
      />
      <div className="grid gap-6 border-t border-borda pt-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Select
            id="troca-minha"
            label="Minha tarefa"
            value={minha}
            onChange={(e) => setMinha(e.target.value)}
          >
            <option value="">Escolha uma tarefa sua</option>
            {minhas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.titulo} · {diaMes(t.prazo)}
              </option>
            ))}
          </Select>
          <Select
            id="troca-dele"
            label="Trocar por"
            value={dele}
            onChange={(e) => setDele(e.target.value)}
          >
            <option value="">Escolha a tarefa de outro morador</option>
            {dosOutros.map((t) => (
              <option key={t.id} value={t.id}>
                {t.responsavel.nome} · {t.titulo} · {diaMes(t.prazo)}
              </option>
            ))}
          </Select>
          {pedir.error && <p className="text-sm text-perigo">{pedir.error.message}</p>}
          <div>
            <Button tamanho="sm" disabled={!minha || !dele || pedir.isPending} onClick={enviar}>
              Enviar pedido de troca
            </Button>
          </div>
        </div>

        <div>
          {recebidos.length === 0 && enviados.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhum pedido de troca pendente.</p>
          ) : (
            <ul className="divide-y divide-borda">
              {recebidos.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-[15px] font-medium">
                      {p.solicitante.nome} quer trocar de tarefa
                    </p>
                    <p className="text-sm text-texto-suave">
                      {descrever(p.tarefaSolicitante)} pela sua {descrever(p.tarefaDestinatario)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <IconButton
                      rotulo="Aceitar troca"
                      variante="escuro"
                      disabled={acao.isPending}
                      onClick={() => acao.mutate({ id: p.id, acao: 'aceitar' })}
                    >
                      <Aceitar />
                    </IconButton>
                    <IconButton
                      rotulo="Recusar troca"
                      disabled={acao.isPending}
                      onClick={() => acao.mutate({ id: p.id, acao: 'recusar' })}
                    >
                      <Recusar />
                    </IconButton>
                  </div>
                </li>
              ))}
              {enviados.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-[15px] font-medium">Aguardando {p.destinatario.nome}</p>
                    <p className="text-sm text-texto-suave">
                      Sua {descrever(p.tarefaSolicitante)} pela {descrever(p.tarefaDestinatario)}
                    </p>
                  </div>
                  <Button
                    variante="secundario"
                    tamanho="sm"
                    disabled={acao.isPending}
                    onClick={() => acao.mutate({ id: p.id, acao: 'cancelar' })}
                  >
                    Cancelar
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {acao.error && <p className="mt-2 text-sm text-perigo">{acao.error.message}</p>}
          <p className="mt-3 text-sm text-texto-suave">
            Quando o outro aceita, as tarefas trocam de responsável para todos.
          </p>
        </div>
      </div>
    </Card>
  );
}
