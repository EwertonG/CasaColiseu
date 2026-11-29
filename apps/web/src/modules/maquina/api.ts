import { useQuery } from '@tanstack/react-query';
import type { EscalaSemana } from '@casacoliseu/shared';
import { api } from '../../lib/api';

export const CHAVE_MAQUINA = ['maquina'] as const;

export function useEscalaSemana(inicio?: string) {
  const caminho = inicio
    ? `/maquina/semana?inicio=${encodeURIComponent(inicio)}`
    : '/maquina/semana';
  return useQuery({
    queryKey: [...CHAVE_MAQUINA, 'semana', inicio ?? 'atual'],
    queryFn: () => api<EscalaSemana>(caminho),
  });
}
