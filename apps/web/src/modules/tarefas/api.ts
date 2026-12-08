import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ConfigRodizio,
  ListaTrocasTarefa,
  PedidoTrocaTarefa,
  TrocaTarefaInput,
  RodizioInput,
  SemanaTarefas,
  Tarefa,
  TarefaInput,
} from '@casacoliseu/shared';
import { api } from '../../lib/api';

const CHAVE = ['tarefas'] as const;

export function useTarefasDaSemana(semana: string) {
  return useQuery({
    queryKey: [...CHAVE, semana],
    queryFn: () => api<SemanaTarefas>(`/tarefas?semana=${semana}`),
    placeholderData: keepPreviousData,
  });
}

function useAtualizarTarefas() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: CHAVE });
}

export function useMarcarTarefa() {
  const atualizar = useAtualizarTarefas();
  return useMutation({
    mutationFn: ({ id, feita }: { id: string; feita: boolean }) =>
      api<{ tarefa: Tarefa }>(`/tarefas/${id}/status`, { method: 'PATCH', body: { feita } }),
    onSuccess: atualizar,
  });
}

export function useSalvarTarefa() {
  const atualizar = useAtualizarTarefas();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: TarefaInput }) =>
      api<{ tarefa: Tarefa }>(id ? `/tarefas/${id}` : '/tarefas', {
        method: id ? 'PATCH' : 'POST',
        body: dados,
      }),
    onSuccess: atualizar,
  });
}

export function useExcluirTarefa() {
  const atualizar = useAtualizarTarefas();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/tarefas/${id}`, { method: 'DELETE' }),
    onSuccess: atualizar,
  });
}

export function useRodizio(habilitado: boolean) {
  return useQuery({
    queryKey: [...CHAVE, 'rodizio'],
    queryFn: () => api<ConfigRodizio>('/tarefas/rodizio'),
    enabled: habilitado,
  });
}

export function useSalvarRodizio() {
  const atualizar = useAtualizarTarefas();
  return useMutation({
    mutationFn: (dados: RodizioInput) =>
      api<ConfigRodizio>('/tarefas/rodizio', { method: 'PUT', body: dados }),
    onSuccess: atualizar,
  });
}

export function useTrocas() {
  return useQuery({
    queryKey: [...CHAVE, 'trocas'],
    queryFn: () => api<ListaTrocasTarefa>('/tarefas/trocas'),
  });
}

export function usePedirTroca() {
  const atualizar = useAtualizarTarefas();
  return useMutation({
    mutationFn: (dados: TrocaTarefaInput) =>
      api<{ pedido: PedidoTrocaTarefa }>('/tarefas/trocas', { method: 'POST', body: dados }),
    onSuccess: atualizar,
  });
}

export function useAcaoTroca() {
  const atualizar = useAtualizarTarefas();
  return useMutation({
    mutationFn: ({ id, acao }: { id: string; acao: 'aceitar' | 'recusar' | 'cancelar' }) =>
      api<{ pedido: PedidoTrocaTarefa }>(`/tarefas/trocas/${id}/${acao}`, { method: 'POST' }),
    onSuccess: atualizar,
  });
}
