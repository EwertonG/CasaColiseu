import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ContaFixaInput,
  FechamentoDoMes,
  Notinha,
  NotinhaInput,
  Pix,
  StatusNotinha,
  TipoContaFixa,
} from '@casacoliseu/shared';
import { api } from '../../lib/api';
import type { AnoMes } from '../../lib/meses';

const CONTAS = ['contas'] as const;
const NOTINHAS = ['notinhas'] as const;

export function useMes({ ano, mes }: AnoMes) {
  return useQuery({
    queryKey: [...CONTAS, ano, mes],
    queryFn: () => api<FechamentoDoMes>(`/contas/${ano}/${mes}`),
  });
}

export function useMoradoresAtivos() {
  return useQuery({
    queryKey: ['moradores', 'ativos'],
    queryFn: async () =>
      (await api<{ moradores: { id: string; nome: string }[] }>('/moradores/ativos')).moradores,
    staleTime: 60_000,
  });
}

export function useNotinhas(status?: StatusNotinha) {
  return useQuery({
    queryKey: [...NOTINHAS, status ?? 'todas'],
    queryFn: async () =>
      (await api<{ notinhas: Notinha[] }>(`/notinhas${status ? `?status=${status}` : ''}`))
        .notinhas,
  });
}

function useAtualizar() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CONTAS }),
      queryClient.invalidateQueries({ queryKey: NOTINHAS }),
    ]);
}

export function useSalvarNotinha() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: NotinhaInput }) =>
      api<{ notinha: Notinha }>(id ? `/notinhas/${id}` : '/notinhas', {
        method: id ? 'PATCH' : 'POST',
        body: dados,
      }),
    onSuccess: atualizar,
  });
}

export function useExcluirNotinha() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/notinhas/${id}`, { method: 'DELETE' }),
    onSuccess: atualizar,
  });
}

export function useDecidirNotinha() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: ({ id, decisao }: { id: string; decisao: 'aprovar' | 'recusar' }) =>
      api<{ notinha: Notinha }>(`/notinhas/${id}/${decisao}`, { method: 'POST' }),
    onSuccess: atualizar,
  });
}

export function useSalvarContaFixa({ ano, mes }: AnoMes) {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: ({ tipo, dados }: { tipo: TipoContaFixa; dados: ContaFixaInput }) =>
      api<FechamentoDoMes>(`/contas/${ano}/${mes}/fixas/${tipo}`, { method: 'PUT', body: dados }),
    onSuccess: atualizar,
  });
}

export function useFecharOuReabrir({ ano, mes }: AnoMes) {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: (acao: 'fechar' | 'reabrir') =>
      api<FechamentoDoMes>(`/contas/${ano}/${mes}/${acao}`, { method: 'POST' }),
    onSuccess: atualizar,
  });
}

export function useMarcarAcerto({ ano, mes }: AnoMes) {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: ({ moradorId, acertado }: { moradorId: string; acertado: boolean }) =>
      api<FechamentoDoMes>(`/contas/${ano}/${mes}/acertos/${moradorId}`, {
        method: 'PUT',
        body: { acertado },
      }),
    onSuccess: atualizar,
  });
}

export function useSalvarPix() {
  const atualizar = useAtualizar();
  return useMutation({
    mutationFn: (dados: Pix) => api<{ pix: Pix }>('/contas/pix', { method: 'PUT', body: dados }),
    onSuccess: atualizar,
  });
}
