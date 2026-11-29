import { hojeSaoPaulo, segundaDaSemana } from '@casacoliseu/shared';
import { mesAtual } from '../../lib/meses';
import { useSessao } from '../auth/useSessao';
import { useMes, useNotinhas } from '../contas/api';
import { useEscalaSemana, usePedidosTroca } from '../maquina/api';
import { useTarefasDaSemana } from '../tarefas/api';
import { montarResumoInicio } from './resumo';

export function InicioPage() {
  const { usuario } = useSessao();
  const hoje = hojeSaoPaulo();
  const segunda = segundaDaSemana(hoje);
  const mes = mesAtual();

  const { data: semanaTarefas } = useTarefasDaSemana(segunda);
  const { data: escala } = useEscalaSemana();
  const { data: trocas } = usePedidosTroca();
  const { data: fechamento } = useMes(mes);
  const { data: notinhas } = useNotinhas('AGUARDANDO');

  if (!usuario) return null;

  const resumo = montarResumoInicio({
    nome: usuario.nome,
    usuarioId: usuario.id,
    hoje,
    tarefas: semanaTarefas?.tarefas,
    escala,
    trocasRecebidas: trocas?.recebidos,
    fechamento,
    notinhasAguardando: notinhas,
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-5xl">{resumo.titulo}</h1>
        <p className="mt-2 text-lg text-texto-suave">{resumo.subtitulo}</p>
      </header>
    </div>
  );
}
