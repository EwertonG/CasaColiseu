import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  TAMANHO_MAXIMO_DOCUMENTO,
  TIPOS_ARQUIVO_PERMITIDOS,
  type PastaOpcao,
} from '@casacoliseu/shared';
import { Button, Input, Modal, Select } from '../../components/ui';
import { Field } from '../../components/ui/Field';
import { useEnviarDocumento } from './api';

type ModalEnviarDocumentoProps = {
  pastaAtualId: string | null;
  pastas: PastaOpcao[];
  aoFechar: () => void;
};

function removerExtensao(nomeArquivo: string): string {
  return nomeArquivo.replace(/\.[^.]+$/, '').trim() || nomeArquivo;
}

export function ModalEnviarDocumento({
  pastaAtualId,
  pastas,
  aoFechar,
}: ModalEnviarDocumentoProps) {
  const enviarDoc = useEnviarDocumento();
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [nome, setNome] = useState('');
  const [pastaId, setPastaId] = useState(pastaAtualId ?? '');
  const [erroArquivo, setErroArquivo] = useState<string | undefined>();

  const escolherArquivo = (e: ChangeEvent<HTMLInputElement>) => {
    const selecionado = e.target.files?.[0] ?? null;
    setErroArquivo(undefined);
    enviarDoc.reset();

    if (!selecionado) {
      setArquivo(null);
      return;
    }

    if (selecionado.size > TAMANHO_MAXIMO_DOCUMENTO) {
      setArquivo(null);
      setErroArquivo('O arquivo pode ter no máximo 15 MB.');
      return;
    }

    setArquivo(selecionado);
    if (!nome.trim()) {
      setNome(removerExtensao(selecionado.name));
    }
  };

  const submeter = (e: FormEvent) => {
    e.preventDefault();
    if (!arquivo) {
      setErroArquivo('Selecione um arquivo para enviar.');
      return;
    }

    enviarDoc.mutate(
      {
        arquivo,
        nome: nome.trim() || undefined,
        pastaId: pastaId || null,
      },
      { onSuccess: aoFechar },
    );
  };

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Enviar documento"
      descricao="PDF, imagens, textos ou documentos Office (até 15 MB)."
    >
      <form onSubmit={submeter} noValidate className="flex flex-col gap-4">
        <Field id="upload-arquivo" label="Arquivo" erro={erroArquivo}>
          <input
            id="upload-arquivo"
            type="file"
            accept={TIPOS_ARQUIVO_PERMITIDOS.join(',')}
            onChange={escolherArquivo}
            className="block w-full rounded-lg border border-borda-forte bg-white px-3 py-2 text-sm text-texto file:mr-3 file:rounded-md file:border-0 file:bg-tinta file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-creme hover:file:bg-tinta-suave focus:border-tinta focus:outline-none"
          />
        </Field>

        <Input
          id="upload-nome"
          label="Nome de exibição"
          placeholder="ex.: Ata da reunião de dezembro"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />

        <Select
          id="upload-pasta"
          label="Pasta de destino"
          value={pastaId}
          onChange={(e) => setPastaId(e.target.value)}
        >
          <option value="">Documentos (raiz)</option>
          {pastas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.caminho}
            </option>
          ))}
        </Select>

        {enviarDoc.error && (
          <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
            {enviarDoc.error.message}
          </p>
        )}

        <div className="mt-2 flex justify-end gap-3">
          <Button variante="secundario" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={enviarDoc.isPending}>
            {enviarDoc.isPending ? 'Enviando...' : 'Enviar'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
