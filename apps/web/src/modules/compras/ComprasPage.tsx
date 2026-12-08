import { useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import type { ItemCasa } from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader, IconButton, Modal } from '../../components/ui';
import { iconesAcao } from '../../lib/icones';
import { useSessao } from '../auth/useSessao';
import { useAjustarQuantidade, useExcluirItemCasa, useItensCompras } from './api';
import { FormItemCasa } from './FormItemCasa';

type ModalAberto =
  | { tipo: 'novo' }
  | { tipo: 'editar'; item: ItemCasa }
  | { tipo: 'excluir'; item: ItemCasa }
  | null;

function plural(n: number, singular: string, pluralTexto: string) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

export function ComprasPage() {
  const { ehAdmin } = useSessao();
  const { data: itens, isPending, error, refetch } = useItensCompras();
  const ajustar = useAjustarQuantidade();
  const excluir = useExcluirItemCasa();
  const [modal, setModal] = useState<ModalAberto>(null);
  const fecharModal = () => {
    excluir.reset();
    setModal(null);
  };

  const lista = itens ?? [];
  const emFaltaLista = lista.filter((i) => i.emFalta);
  const faltando = emFaltaLista.length;
  const acabando = lista.filter((i) => i.acabando).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-sans text-3xl font-semibold">Compras da casa</h1>
          <p className="mt-1 text-texto-suave">
            {itens
              ? `${plural(faltando, 'item em falta', 'itens em falta')} · ${acabando} acabando · `
              : ''}
            qualquer morador atualiza a quantidade quando usar ou comprar.
          </p>
        </div>
        {ehAdmin && <Button onClick={() => setModal({ tipo: 'novo' })}>Adicionar item</Button>}
      </header>

      {ajustar.error && (
        <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
          {ajustar.error.message}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader
            titulo="Itens da casa"
            lateral={itens ? plural(lista.length, 'item', 'itens') : undefined}
          />

          {isPending && <p className="py-6 text-texto-suave">Carregando itens...</p>}

          {error && (
            <div className="flex items-center gap-3 py-6 text-perigo">
              <p>{error.message}</p>
              <Button variante="secundario" tamanho="sm" onClick={() => refetch()}>
                Tentar de novo
              </Button>
            </div>
          )}

          {itens && lista.length === 0 && (
            <p className="border-t border-borda py-6 text-texto-suave">
              Nenhum item cadastrado na lista da casa ainda.
            </p>
          )}

          {itens && lista.length > 0 && (
            <ul className="divide-y divide-borda border-t border-borda">
              {lista.map((item) => (
                <LinhaItemCasa
                  key={item.id}
                  item={item}
                  ehAdmin={ehAdmin}
                  ocupado={ajustar.isPending && ajustar.variables?.id === item.id}
                  aoAjustar={(quantidade) => ajustar.mutate({ id: item.id, quantidade })}
                  aoEditar={() => setModal({ tipo: 'editar', item })}
                  aoExcluir={() => setModal({ tipo: 'excluir', item })}
                />
              ))}
            </ul>
          )}
        </Card>

        <CardProximoMercado
          itensEmFalta={emFaltaLista}
          carregando={isPending}
          itemOcupadoId={ajustar.isPending ? ajustar.variables?.id : undefined}
          aoMarcarComprado={(item) =>
            ajustar.mutate({ id: item.id, quantidade: Math.max(item.minimo, 1) })
          }
        />
      </div>

      <Modal
        aberto={modal !== null}
        aoFechar={fecharModal}
        titulo={
          modal?.tipo === 'editar'
            ? `Editar "${modal.item.nome}"`
            : modal?.tipo === 'excluir'
              ? `Excluir "${modal.item.nome}"?`
              : 'Adicionar item'
        }
      >
        {modal?.tipo === 'excluir' ? (
          <div className="flex flex-col gap-4">
            <p className="text-[15px]">
              Tem certeza que deseja remover <strong>{modal.item.nome}</strong> da lista da casa?
            </p>
            {excluir.error && (
              <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
                {excluir.error.message}
              </p>
            )}
            <div className="mt-2 flex justify-end gap-3">
              <Button variante="secundario" onClick={fecharModal}>
                Cancelar
              </Button>
              <Button
                variante="perigo"
                disabled={excluir.isPending}
                onClick={() => excluir.mutate(modal.item.id, { onSuccess: fecharModal })}
              >
                {excluir.isPending ? 'Excluindo...' : 'Excluir'}
              </Button>
            </div>
          </div>
        ) : (
          modal && (
            <FormItemCasa
              key={modal.tipo === 'editar' ? modal.item.id : 'novo'}
              item={modal.tipo === 'editar' ? modal.item : undefined}
              aoConcluir={fecharModal}
            />
          )
        )}
      </Modal>
    </div>
  );
}

type LinhaItemCasaProps = {
  item: ItemCasa;
  ehAdmin: boolean;
  ocupado: boolean;
  aoAjustar: (quantidade: number) => void;
  aoEditar: () => void;
  aoExcluir: () => void;
};

function LinhaItemCasa({
  item,
  ehAdmin,
  ocupado,
  aoAjustar,
  aoEditar,
  aoExcluir,
}: LinhaItemCasaProps) {
  const { editar: Editar } = iconesAcao;

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="text-[15px] font-medium">{item.nome}</p>
        <p className="text-sm text-texto-suave">
          {item.quantidade} {item.unidade} · mínimo {item.minimo}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {item.emFalta ? (
          <Badge tom="perigo">Em falta</Badge>
        ) : item.acabando ? (
          <Badge tom="aviso">Acabando</Badge>
        ) : (
          <Badge tom="sucesso">Em estoque</Badge>
        )}

        <IconButton
          rotulo={`Diminuir a quantidade de "${item.nome}"`}
          disabled={ocupado || item.quantidade === 0}
          onClick={() => aoAjustar(item.quantidade - 1)}
        >
          <Minus />
        </IconButton>
        <span className="w-8 text-center text-[15px] font-semibold tabular-nums">
          {item.quantidade}
        </span>
        <IconButton
          rotulo={`Aumentar a quantidade de "${item.nome}"`}
          disabled={ocupado || item.quantidade >= 9999}
          onClick={() => aoAjustar(item.quantidade + 1)}
        >
          <Plus />
        </IconButton>

        {ehAdmin && (
          <>
            <IconButton rotulo={`Editar "${item.nome}"`} onClick={aoEditar}>
              <Editar />
            </IconButton>
            <IconButton rotulo={`Excluir "${item.nome}"`} variante="perigo" onClick={aoExcluir}>
              <Trash2 />
            </IconButton>
          </>
        )}
      </div>
    </li>
  );
}

type CardProximoMercadoProps = {
  itensEmFalta: ItemCasa[];
  carregando: boolean;
  itemOcupadoId?: string;
  aoMarcarComprado: (item: ItemCasa) => void;
};

function CardProximoMercado({
  itensEmFalta,
  carregando,
  itemOcupadoId,
  aoMarcarComprado,
}: CardProximoMercadoProps) {
  const { concluir: Concluir } = iconesAcao;

  return (
    <Card>
      <CardHeader
        titulo="Para a próxima ida ao mercado"
        lateral={carregando ? undefined : `${itensEmFalta.length} em falta`}
      />

      {carregando ? (
        <p className="py-4 text-sm text-texto-suave">Carregando...</p>
      ) : itensEmFalta.length === 0 ? (
        <p className="border-t border-borda py-4 text-sm text-texto-suave">
          Tudo em estoque! Nenhum item precisa ser comprado agora.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-borda border-t border-borda">
            {itensEmFalta.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0 text-[15px] font-medium">{item.nome}</span>
                <Button
                  variante="secundario"
                  tamanho="sm"
                  disabled={itemOcupadoId === item.id}
                  onClick={() => aoMarcarComprado(item)}
                >
                  <Concluir className="size-4" />
                  Marcar comprado
                </Button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-texto-suave">
            Ao marcar como comprado, o item volta com a quantidade mínima. Se comprou mais, ajuste
            no + ao lado.
          </p>
        </>
      )}
    </Card>
  );
}
