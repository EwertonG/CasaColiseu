import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ConteudoPasta,
  CriarPastaInput,
  DocumentoItem,
  HistoricoDocumentoItem,
  MoverDocumentoInput,
  PastaItem,
  PastaOpcao,
  RenomearDocumentoInput,
  RenomearPastaInput,
} from '@casacoliseu/shared';
import { api, ApiError } from '../../lib/api';

export const CHAVE_DOCUMENTOS = ['documentos'] as const;

export function useConteudoPasta(pastaId: string | null) {
  const caminho = pastaId ? `/documentos?pastaId=${encodeURIComponent(pastaId)}` : '/documentos';
  return useQuery({
    queryKey: [...CHAVE_DOCUMENTOS, 'conteudo', pastaId ?? 'raiz'],
    queryFn: () => api<ConteudoPasta>(caminho),
  });
}

export function useTodasPastas() {
  return useQuery({
    queryKey: [...CHAVE_DOCUMENTOS, 'pastas'],
    queryFn: async () => (await api<{ pastas: PastaOpcao[] }>('/documentos/pastas')).pastas,
  });
}

export function useDocumentosRecentes() {
  return useQuery({
    queryKey: [...CHAVE_DOCUMENTOS, 'recentes'],
    queryFn: async () =>
      (await api<{ documentos: DocumentoItem[] }>('/documentos/recentes')).documentos,
  });
}

export function useHistoricoDocumentos() {
  return useQuery({
    queryKey: [...CHAVE_DOCUMENTOS, 'historico'],
    queryFn: async () =>
      (await api<{ historico: HistoricoDocumentoItem[] }>('/documentos/historico')).historico,
  });
}

function useAtualizarDocumentos() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: CHAVE_DOCUMENTOS });
}

export function useCriarPasta() {
  const atualizar = useAtualizarDocumentos();
  return useMutation({
    mutationFn: (dados: CriarPastaInput) =>
      api<{ pasta: PastaItem }>('/documentos/pastas', { method: 'POST', body: dados }),
    onSuccess: atualizar,
  });
}

export function useRenomearPasta() {
  const atualizar = useAtualizarDocumentos();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: RenomearPastaInput }) =>
      api<{ pasta: PastaItem }>(`/documentos/pastas/${id}`, { method: 'PATCH', body: dados }),
    onSuccess: atualizar,
  });
}

export function useExcluirPasta() {
  const atualizar = useAtualizarDocumentos();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/documentos/pastas/${id}`, { method: 'DELETE' }),
    onSuccess: atualizar,
  });
}

export function useRenomearDocumento() {
  const atualizar = useAtualizarDocumentos();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: RenomearDocumentoInput }) =>
      api<{ documento: DocumentoItem }>(`/documentos/${id}/renomear`, {
        method: 'PATCH',
        body: dados,
      }),
    onSuccess: atualizar,
  });
}

export function useMoverDocumento() {
  const atualizar = useAtualizarDocumentos();
  return useMutation({
    mutationFn: ({ id, dados }: { id: string; dados: MoverDocumentoInput }) =>
      api<{ documento: DocumentoItem }>(`/documentos/${id}/mover`, {
        method: 'PATCH',
        body: dados,
      }),
    onSuccess: atualizar,
  });
}

export function useExcluirDocumento() {
  const atualizar = useAtualizarDocumentos();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/documentos/${id}`, { method: 'DELETE' }),
    onSuccess: atualizar,
  });
}

export type EnviarDocumentoInput = {
  arquivo: File;
  nome?: string;
  pastaId?: string | null;
};

async function enviarFormData(
  entrada: EnviarDocumentoInput,
): Promise<{ documento: DocumentoItem }> {
  const form = new FormData();
  form.append('arquivo', entrada.arquivo);
  if (entrada.nome?.trim()) {
    form.append('nome', entrada.nome.trim());
  }
  if (entrada.pastaId) {
    form.append('pastaId', entrada.pastaId);
  }

  let res: Response;
  try {
    res = await fetch('/api/documentos/upload', {
      method: 'POST',
      credentials: 'include',
      body: form,
    });
  } catch {
    throw new ApiError(0, 'Não foi possível falar com o servidor. Verifique sua conexão.');
  }

  const dados = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      dados?.erro ?? 'Não foi possível enviar o documento.',
      dados?.campos ?? [],
    );
  }
  return dados as { documento: DocumentoItem };
}

export function useEnviarDocumento() {
  const atualizar = useAtualizarDocumentos();
  return useMutation({
    mutationFn: enviarFormData,
    onSuccess: atualizar,
  });
}

export async function baixarDocumento(doc: DocumentoItem): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api/documentos/${doc.id}/download`, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    throw new ApiError(0, 'Não foi possível falar com o servidor para baixar o arquivo.');
  }

  if (!res.ok) {
    const dados = await res.json().catch(() => null);
    throw new ApiError(res.status, dados?.erro ?? 'Não foi possível baixar o documento.');
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const extMatch = /\.[^.]+$/.exec(doc.nomeOriginal);
  const ext = extMatch ? extMatch[0] : '';
  const nomeDownload =
    ext && !doc.nome.toLowerCase().endsWith(ext.toLowerCase()) ? `${doc.nome}${ext}` : doc.nome;

  const link = document.createElement('a');
  link.href = url;
  link.download = nomeDownload;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
