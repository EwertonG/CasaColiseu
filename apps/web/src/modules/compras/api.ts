import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ItemCasa, ItemCasaInput } from '@casacoliseu/shared';
import { api } from '../../lib/api';

export const CHAVE_COMPRAS = ['compras'] as const;

export function useItensCompras() {
  return useQuery({
    queryKey: CHAVE_COMPRAS,
    queryFn: async () => (await api<{ itens: ItemCasa[] }>('/compras')).itens,
  });
}

function useAtualizarCompras() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: CHAVE_COMPRAS });
}

export function useSalvarItemCasa() {
  const atualizar = useAtualizarCompras();
  return useMutation({
    mutationFn: ({ id, dados }: { id?: string; dados: ItemCasaInput }) =>
      api<{ item: ItemCasa }>(id ? `/compras/${id}` : '/compras', {
        method: id ? 'PUT' : 'POST',
        body: dados,
      }),
    onSuccess: atualizar,
  });
}

export function useExcluirItemCasa() {
  const atualizar = useAtualizarCompras();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/compras/${id}`, { method: 'DELETE' }),
    onSuccess: atualizar,
  });
}

export function useAlternarStatusItem() {
  const atualizar = useAtualizarCompras();
  return useMutation({
    mutationFn: ({ id, emFalta }: { id: string; emFalta?: boolean }) =>
      api<{ item: ItemCasa }>(`/compras/${id}/status`, {
        method: 'PATCH',
        body: emFalta === undefined ? {} : { emFalta },
      }),
    onSuccess: atualizar,
  });
}
