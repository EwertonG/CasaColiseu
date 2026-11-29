import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CriarPedidoTrocaInput,
  DiaEscala,
  EscalaSemana,
  ListaPedidosTroca,
  Morador,
  PedidoTroca,
} from '@casacoliseu/shared';
import { api } from '../../lib/api';

export const CHAVE_MAQUINA = ['maquina'] as const;
const CHAVE_MORADORES = ['moradores'] as const;

export function useEscalaSemana(inicio?: string) {
  const caminho = inicio
    ? `/maquina/semana?inicio=${encodeURIComponent(inicio)}`
    : '/maquina/semana';
  return useQuery({
    queryKey: [...CHAVE_MAQUINA, 'semana', inicio ?? 'atual'],
    queryFn: () => api<EscalaSemana>(caminho),
  });
}

export function useMoradoresAtivos(habilitado: boolean) {
  return useQuery({
    queryKey: CHAVE_MORADORES,
    queryFn: async () => (await api<{ moradores: Morador[] }>('/moradores')).moradores,
    select: (moradores) => moradores.filter((m) => m.ativo),
    enabled: habilitado,
  });
}

export function useAlterarDiaMaquina() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ data, moradorIds }: { data: string; moradorIds: string[] }) =>
      api<{ dia: DiaEscala }>(`/maquina/dia/${data}`, { method: 'PUT', body: { moradorIds } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_MAQUINA }),
  });
}

export function useCriarPedidoTroca() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dados: CriarPedidoTrocaInput) =>
      api<{ pedido: PedidoTroca }>('/maquina/trocas', { method: 'POST', body: dados }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_MAQUINA }),
  });
}

export function usePedidosTroca() {
  return useQuery({
    queryKey: [...CHAVE_MAQUINA, 'trocas'],
    queryFn: () => api<ListaPedidosTroca>('/maquina/trocas'),
  });
}

export function useAceitarTroca() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ pedido: PedidoTroca }>(`/maquina/trocas/${id}/aceitar`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_MAQUINA }),
  });
}

export function useRecusarTroca() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ pedido: PedidoTroca }>(`/maquina/trocas/${id}/recusar`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_MAQUINA }),
  });
}

export function useCancelarTroca() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ pedido: PedidoTroca }>(`/maquina/trocas/${id}/cancelar`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CHAVE_MAQUINA }),
  });
}
