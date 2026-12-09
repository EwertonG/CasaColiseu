import { hojeSaoPaulo, segundaDaSemana } from '@casacoliseu/shared';
import { mesAtual } from '../../lib/meses';
import { useSessao } from '../auth/useSessao';
import { CardSaldo } from '../contas/CardSaldo';
import { useMes, useNotinhas } from '../contas/api';
import { useEscalaSemana, usePedidosTroca } from '../maquina/api';
import { useTarefasDaSemana } from '../tarefas/api';
import { CardEscala } from './CardEscala';
import { CardPendencias } from './CardPendencias';
import { montarResumoInicio } from './resumo';

export function InicioPage() {
  const { usuario, ehAdmin } = useSessao();
  const hoje = hojeSaoPaulo();
  const segunda = segundaDaSemana(hoje);
  const mes = mesAtual();

  const tarefasQuery = useTarefasDaSemana(segunda);
  const escalaQuery = useEscalaSemana();
  const trocasQuery = usePedidosTroca();
  const fechamentoQuery = useMes(mes);
  const notinhasQuery = useNotinhas('AGUARDANDO');

  if (!usuario) return null;

  const resumo = montarResumoInicio({
    nome: usuario.nome,
    usuarioId: usuario.id,
    hoje,
    tarefas: tarefasQuery.data?.tarefas,
    escala: escalaQuery.data,
    trocasRecebidas: trocasQuery.data?.recebidos,
    fechamento: fechamentoQuery.data,
    notinhasAguardando: notinhasQuery.data,
  });

  const carregandoPendencias =
    tarefasQuery.isPending ||
    trocasQuery.isPending ||
    fechamentoQuery.isPending ||
    notinhasQuery.isPending;

  const erroPendencias =
    tarefasQuery.error ?? trocasQuery.error ?? fechamentoQuery.error ?? notinhasQuery.error;

  const tentarDeNovo = () => {
    void tarefasQuery.refetch();
    void trocasQuery.refetch();
    void fechamentoQuery.refetch();
    void notinhasQuery.refetch();
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-sans text-3xl font-semibold">{resumo.titulo}</h1>
        <p className="mt-1 text-texto-suave">{resumo.subtitulo}</p>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <CardPendencias
          usuarioId={usuario.id}
          ehAdmin={ehAdmin}
          hoje={hoje}
          mes={mes}
          tarefas={tarefasQuery.data?.tarefas ?? []}
          trocasRecebidas={trocasQuery.data?.recebidos ?? []}
          fechamento={fechamentoQuery.data}
          notinhasAguardando={notinhasQuery.data ?? []}
          carregando={carregandoPendencias}
          erro={erroPendencias}
          aoTentarDeNovo={tentarDeNovo}
        />
        <CardSaldo mes={mes} />
      </div>

      <CardEscala
        usuarioId={usuario.id}
        hoje={hoje}
        escala={escalaQuery.data}
        carregando={escalaQuery.isPending}
        erro={escalaQuery.error}
        aoTentarDeNovo={() => void escalaQuery.refetch()}
      />
    </div>
  );
}
