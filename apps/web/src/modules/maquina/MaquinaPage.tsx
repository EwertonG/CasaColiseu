import { useState, type FormEvent } from 'react';
import {
  diaSemanaDe,
  hojeSaoPaulo,
  segundaDaSemana,
  somarDias,
  type DiaEscala,
  type Morador,
} from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader, IconButton, Select } from '../../components/ui';
import { cn } from '../../lib/cn';
import { iconesAcao } from '../../lib/icones';
import { useSessao } from '../auth/useSessao';
import {
  useAceitarTroca,
  useAlterarDiaMaquina,
  useCancelarTroca,
  useCriarPedidoTroca,
  useEscalaSemana,
  useMoradoresAtivos,
  usePedidosTroca,
  useRecusarTroca,
} from './api';

const rotuloCurto: Record<number, string> = {
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
  7: 'Dom',
};

const rotuloLongo: Record<number, string> = {
  1: 'segunda-feira',
  2: 'terça-feira',
  3: 'quarta-feira',
  4: 'quinta-feira',
  5: 'sexta-feira',
  6: 'sábado',
  7: 'domingo',
};

const rotuloTroca: Record<number, string> = {
  1: 'segunda',
  2: 'terça',
  3: 'quarta',
  4: 'quinta',
  5: 'sexta',
  6: 'sábado',
  7: 'domingo',
};

function formatarDiaMes(dataIso: string) {
  const [, mes, dia] = dataIso.split('-');
  return `${dia}/${mes}`;
}

function formatarDiaTroca(dataIso: string) {
  return `${rotuloTroca[diaSemanaDe(dataIso)]}, ${formatarDiaMes(dataIso)}`;
}

function listarTextos(itens: string[]) {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

export function MaquinaPage() {
  const { usuario, ehAdmin } = useSessao();
  const hoje = hojeSaoPaulo();
  const segundaAtual = segundaDaSemana(hoje);
  const [inicioSemana, setInicioSemana] = useState(segundaAtual);
  const { data: escala, isPending, error, refetch } = useEscalaSemana(inicioSemana);
  const { data: moradoresAtivos = [] } = useMoradoresAtivos(ehAdmin);
  const alterarDia = useAlterarDiaMaquina();

  const meusDias =
    escala?.dias.filter((dia) => dia.moradores.some((m) => m.id === usuario?.id)) ?? [];

  const subtitulo = escala
    ? `Semana de ${formatarDiaMes(escala.inicio)} a ${formatarDiaMes(escala.fim)} · ${
        meusDias.length > 0
          ? `sua vez é ${listarTextos(
              meusDias.map((d) => `${rotuloLongo[d.diaSemana]}, ${formatarDiaMes(d.data)}`),
            )}`
          : 'você não tem dia nesta semana'
      }`
    : 'Carregando semana...';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-sans text-3xl font-semibold">Máquina de lavar</h1>
          <p className="mt-1 text-texto-suave">{subtitulo}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variante="secundario"
            tamanho="sm"
            onClick={() => setInicioSemana((atual) => somarDias(atual, -7))}
          >
            ← Semana anterior
          </Button>
          <Button
            variante="secundario"
            tamanho="sm"
            disabled={inicioSemana === segundaAtual}
            onClick={() => setInicioSemana(segundaAtual)}
          >
            Esta semana
          </Button>
          <Button
            variante="secundario"
            tamanho="sm"
            onClick={() => setInicioSemana((atual) => somarDias(atual, 7))}
          >
            Próxima semana →
          </Button>
        </div>
      </header>

      {ehAdmin && (
        <div className="rounded-xl border border-amarelo bg-amarelo-claro px-4 py-3 text-sm text-tinta">
          <strong>Perfil de administrador:</strong> você pode alterar o morador de qualquer dia
          diretamente, sem esperar pedido de troca.
        </div>
      )}

      <Card>
        <CardHeader titulo="Escala da semana" lateral="Seu dia em amarelo" />

        {isPending && <p className="py-6 text-texto-suave">Carregando escala...</p>}

        {error && (
          <div className="flex items-center gap-3 py-6 text-perigo">
            <p>{error.message}</p>
            <Button variante="secundario" tamanho="sm" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}

        {alterarDia.error && (
          <p role="alert" className="mb-3 rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
            {alterarDia.error.message}
          </p>
        )}

        {escala && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
            {escala.dias.map((dia) => (
              <CardDia
                key={dia.data}
                dia={dia}
                ehHoje={dia.data === hoje}
                usuarioId={usuario?.id}
                ehAdmin={ehAdmin}
                moradoresAtivos={moradoresAtivos}
                salvando={alterarDia.isPending && alterarDia.variables?.data === dia.data}
                aoAlterarMoradores={(moradorIds) =>
                  alterarDia.mutate({ data: dia.data, moradorIds })
                }
              />
            ))}
          </div>
        )}
      </Card>

      {escala && usuario && (
        <div className={cn('grid items-start gap-4', meusDias.length > 0 && 'md:grid-cols-2')}>
          {meusDias.length > 0 && (
            <CardPedirTroca
              dias={escala.dias}
              meusDias={meusDias}
              usuarioId={usuario.id}
              hoje={hoje}
            />
          )}
          <CardPedidosTroca />
        </div>
      )}
    </div>
  );
}

type CardDiaProps = {
  dia: DiaEscala;
  ehHoje: boolean;
  usuarioId?: string;
  ehAdmin: boolean;
  moradoresAtivos: Morador[];
  salvando: boolean;
  aoAlterarMoradores: (moradorIds: string[]) => void;
};

function CardDia({
  dia,
  ehHoje,
  usuarioId,
  ehAdmin,
  moradoresAtivos,
  salvando,
  aoAlterarMoradores,
}: CardDiaProps) {
  const ehSeuDia = Boolean(usuarioId && dia.moradores.some((m) => m.id === usuarioId));
  const nomes = dia.moradores.map((m) => (m.id === usuarioId ? `${m.nome} (você)` : m.nome));
  const primeiroId = dia.moradores[0]?.id ?? '';
  const segundoId = dia.moradores[1]?.id ?? '';

  const mudarPrimeiro = (novoId: string) => {
    if (!novoId) {
      aoAlterarMoradores(segundoId ? [segundoId] : []);
      return;
    }
    const ids = segundoId && segundoId !== novoId ? [novoId, segundoId] : [novoId];
    aoAlterarMoradores(ids);
  };

  const mudarSegundo = (novoId: string) => {
    if (!primeiroId) return;
    aoAlterarMoradores(novoId ? [primeiroId, novoId] : [primeiroId]);
  };

  return (
    <div
      className={cn(
        'flex min-h-28 flex-col justify-between rounded-xl p-3.5 transition',
        ehSeuDia ? 'bg-amarelo text-tinta' : 'bg-creme/50',
        ehHoje
          ? 'border-2 border-tinta'
          : ehSeuDia
            ? 'border border-amarelo-escuro/40'
            : 'border border-borda',
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">
            {rotuloCurto[dia.diaSemana]} · {formatarDiaMes(dia.data)}
          </span>
          {ehHoje && <Badge className="px-2 py-0 text-xs">Hoje</Badge>}
        </div>

        <p
          className={cn(
            'mt-3 text-sm font-medium',
            nomes.length === 0 &&
              (ehSeuDia ? 'font-normal text-tinta/70' : 'font-normal text-texto-suave'),
          )}
        >
          {nomes.length > 0 ? listarTextos(nomes) : 'Sem morador'}
        </p>
      </div>

      {ehAdmin && (
        <div
          className={cn(
            'mt-3 space-y-1.5 border-t pt-2.5',
            ehSeuDia ? 'border-tinta/20' : 'border-borda',
          )}
        >
          <label
            htmlFor={`morador-1-${dia.data}`}
            className={cn(
              'block text-xs font-medium',
              ehSeuDia ? 'text-tinta/80' : 'text-texto-suave',
            )}
          >
            Alterar morador
          </label>
          <select
            id={`morador-1-${dia.data}`}
            value={primeiroId}
            disabled={salvando}
            onChange={(e) => mudarPrimeiro(e.target.value)}
            className="h-8 w-full rounded-md border border-borda-forte bg-white px-2 text-xs text-texto focus:border-tinta focus:outline-none disabled:opacity-60"
          >
            <option value="">Ninguém</option>
            {moradoresAtivos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>

          {primeiroId && moradoresAtivos.length > 1 && (
            <select
              id={`morador-2-${dia.data}`}
              aria-label={`Segundo morador de ${rotuloCurto[dia.diaSemana]}`}
              value={segundoId}
              disabled={salvando}
              onChange={(e) => mudarSegundo(e.target.value)}
              className="h-8 w-full rounded-md border border-borda-forte bg-white px-2 text-xs text-texto focus:border-tinta focus:outline-none disabled:opacity-60"
            >
              <option value="">+ 2º morador</option>
              {moradoresAtivos
                .filter((m) => m.id !== primeiroId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}

type CardPedirTrocaProps = {
  dias: DiaEscala[];
  meusDias: DiaEscala[];
  usuarioId: string;
  hoje: string;
};

function CardPedirTroca({ dias, meusDias, usuarioId, hoje }: CardPedirTrocaProps) {
  const criarTroca = useCriarPedidoTroca();
  const meusDiasFuturos = meusDias.filter((d) => d.data >= hoje);
  const [meuDiaEscolhido, setMeuDiaEscolhido] = useState('');
  const [alvoEscolhido, setAlvoEscolhido] = useState('');
  const [enviado, setEnviado] = useState(false);

  const meuDiaAtual =
    meusDiasFuturos.find((d) => d.data === meuDiaEscolhido) ?? meusDiasFuturos[0] ?? null;

  const idsNoMeuDia = new Set(meuDiaAtual?.moradores.map((m) => m.id) ?? []);

  const opcoes = meuDiaAtual
    ? dias
        .filter(
          (d) =>
            d.data >= hoje &&
            d.data !== meuDiaAtual.data &&
            !d.moradores.some((m) => m.id === usuarioId),
        )
        .flatMap((d) =>
          d.moradores
            .filter((m) => !idsNoMeuDia.has(m.id))
            .map((m) => ({
              valor: `${m.id}|${d.data}`,
              rotulo: `${m.nome} · ${rotuloTroca[d.diaSemana]}, ${formatarDiaMes(d.data)}`,
              moradorId: m.id,
              data: d.data,
            })),
        )
    : [];

  const opcaoSelecionada = opcoes.find((o) => o.valor === alvoEscolhido) ?? opcoes[0] ?? null;

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!meuDiaAtual || !opcaoSelecionada) return;
    setEnviado(false);
    criarTroca.mutate(
      {
        meuDia: meuDiaAtual.data,
        comMoradorId: opcaoSelecionada.moradorId,
        diaDele: opcaoSelecionada.data,
      },
      { onSuccess: () => setEnviado(true) },
    );
  };

  return (
    <Card>
      <CardHeader titulo="Pedir uma troca" />

      {meusDiasFuturos.length === 0 ? (
        <p className="text-sm text-texto-suave">Seu dia nesta semana já passou.</p>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          {meusDiasFuturos.length > 1 && (
            <Select
              id="troca-meu-dia"
              label="Seu dia"
              value={meuDiaAtual?.data ?? ''}
              onChange={(e) => {
                setMeuDiaEscolhido(e.target.value);
                setEnviado(false);
              }}
            >
              {meusDiasFuturos.map((d) => (
                <option key={d.data} value={d.data}>
                  {rotuloTroca[d.diaSemana]}, {formatarDiaMes(d.data)}
                </option>
              ))}
            </Select>
          )}

          <Select
            id="troca-alvo"
            label="Trocar com quem?"
            value={opcaoSelecionada?.valor ?? ''}
            disabled={opcoes.length === 0 || criarTroca.isPending}
            onChange={(e) => {
              setAlvoEscolhido(e.target.value);
              setEnviado(false);
            }}
          >
            {opcoes.length === 0 ? (
              <option value="">Nenhum morador disponível nos próximos dias</option>
            ) : (
              opcoes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))
            )}
          </Select>

          {criarTroca.error && (
            <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
              {criarTroca.error.message}
            </p>
          )}

          {enviado && !criarTroca.error && (
            <p className="rounded-lg bg-sucesso-claro px-3 py-2 text-sm text-sucesso">
              Pedido de troca enviado.
            </p>
          )}

          <Button type="submit" disabled={!opcaoSelecionada || criarTroca.isPending}>
            {criarTroca.isPending ? 'Enviando...' : 'Enviar pedido de troca'}
          </Button>
        </form>
      )}
    </Card>
  );
}

function CardPedidosTroca() {
  const { concluir: Concluir, recusar: Recusar } = iconesAcao;
  const { data: trocas, isPending, error } = usePedidosTroca();
  const aceitar = useAceitarTroca();
  const recusar = useRecusarTroca();
  const cancelar = useCancelarTroca();

  const recebidos = trocas?.recebidos ?? [];
  const enviados = trocas?.enviados ?? [];
  const ocupado = aceitar.isPending || recusar.isPending || cancelar.isPending;
  const erroAcao = aceitar.error ?? recusar.error ?? cancelar.error;

  const limparErros = () => {
    aceitar.reset();
    recusar.reset();
    cancelar.reset();
  };

  return (
    <Card>
      <CardHeader titulo="Pedidos de troca" lateral={`${recebidos.length} aguardando você`} />

      {isPending && <p className="py-4 text-sm text-texto-suave">Carregando pedidos...</p>}

      {error && <p className="py-4 text-sm text-perigo">{error.message}</p>}

      {erroAcao && (
        <p role="alert" className="mb-3 rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
          {erroAcao.message}
        </p>
      )}

      {trocas && recebidos.length === 0 && enviados.length === 0 && (
        <p className="py-2 text-sm text-texto-suave">Nenhum pedido de troca pendente.</p>
      )}

      {trocas && (recebidos.length > 0 || enviados.length > 0) && (
        <ul className="divide-y divide-borda border-t border-borda">
          {recebidos.map((pedido) => (
            <li key={pedido.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium">
                  {pedido.solicitante.nome} quer trocar o dia dele
                </p>
                <p className="text-sm text-texto-suave">
                  {formatarDiaTroca(pedido.diaSolicitante)}, pelo seu dia,{' '}
                  {formatarDiaTroca(pedido.diaDestinatario)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <IconButton
                  rotulo={`Aceitar troca com ${pedido.solicitante.nome}`}
                  variante="escuro"
                  disabled={ocupado}
                  onClick={() => {
                    limparErros();
                    aceitar.mutate(pedido.id);
                  }}
                >
                  <Concluir />
                </IconButton>
                <IconButton
                  rotulo={`Recusar troca com ${pedido.solicitante.nome}`}
                  variante="contorno"
                  disabled={ocupado}
                  onClick={() => {
                    limparErros();
                    recusar.mutate(pedido.id);
                  }}
                >
                  <Recusar />
                </IconButton>
              </div>
            </li>
          ))}

          {enviados.map((pedido) => (
            <li key={pedido.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium">
                  Pedido enviado para {pedido.destinatario.nome}
                </p>
                <p className="text-sm text-texto-suave">
                  seu dia, {formatarDiaTroca(pedido.diaSolicitante)}, por{' '}
                  {formatarDiaTroca(pedido.diaDestinatario)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge tom="aviso">Pendente</Badge>
                <Button
                  variante="secundario"
                  tamanho="sm"
                  disabled={ocupado}
                  onClick={() => {
                    limparErros();
                    cancelar.mutate(pedido.id);
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-sm text-texto-suave">
        Quando você aceita, a escala é atualizada para todos.
      </p>
    </Card>
  );
}
