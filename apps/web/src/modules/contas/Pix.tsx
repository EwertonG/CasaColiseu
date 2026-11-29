import { useState, type FormEvent } from 'react';
import { pixSchema, type Pix } from '@casacoliseu/shared';
import { Button, Card, CardHeader, Input, Modal } from '../../components/ui';
import { useSessao } from '../auth/useSessao';
import { useSalvarPix } from './api';

export function CardPix({ pix }: { pix: Pix | null }) {
  const { ehAdmin } = useSessao();
  const [editando, setEditando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const copiar = async () => {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.chavePix);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <Card>
      <CardHeader
        titulo="Pagar via Pix"
        lateral={
          ehAdmin && (
            <Button variante="link" tamanho="sm" onClick={() => setEditando(true)}>
              {pix ? 'Editar' : 'Configurar'}
            </Button>
          )
        }
      />
      {pix ? (
        <div className="space-y-3 border-t border-borda pt-3">
          <div>
            <p className="text-sm text-texto-suave">Quem recebe</p>
            <p className="text-[15px] font-medium">{pix.nomeRecebedor}</p>
          </div>
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-texto-suave">Chave Pix</p>
              <p className="truncate text-[15px] font-medium">{pix.chavePix}</p>
            </div>
            <Button variante="secundario" tamanho="sm" onClick={copiar}>
              {copiado ? 'Copiada!' : 'Copiar'}
            </Button>
          </div>
        </div>
      ) : (
        <p className="border-t border-borda pt-3 text-sm text-texto-suave">
          {ehAdmin
            ? 'Configure quem recebe os pagamentos da república.'
            : 'O administrador ainda não configurou o Pix da república.'}
        </p>
      )}

      <Modal aberto={editando} aoFechar={() => setEditando(false)} titulo="Pix da república">
        {editando && <FormPix pix={pix} aoConcluir={() => setEditando(false)} />}
      </Modal>
    </Card>
  );
}

function FormPix({ pix, aoConcluir }: { pix: Pix | null; aoConcluir: () => void }) {
  const salvar = useSalvarPix();
  const [nome, setNome] = useState(pix?.nomeRecebedor ?? '');
  const [chave, setChave] = useState(pix?.chavePix ?? '');
  const [erros, setErros] = useState<Record<string, string>>({});

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const validado = pixSchema.safeParse({ nomeRecebedor: nome, chavePix: chave });
    if (!validado.success) {
      setErros(
        Object.fromEntries(validado.error.issues.map((i) => [String(i.path[0]), i.message])),
      );
      return;
    }
    salvar.mutate(validado.data, { onSuccess: aoConcluir });
  };

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Input
        id="pix-nome"
        label="Quem recebe"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        erro={erros.nomeRecebedor}
      />
      <Input
        id="pix-chave"
        label="Chave Pix"
        placeholder="Telefone, e-mail, CPF ou chave aleatória"
        value={chave}
        onChange={(e) => setChave(e.target.value)}
        erro={erros.chavePix}
      />
      {salvar.error && <p className="text-sm text-perigo">{salvar.error.message}</p>}
      <div className="flex justify-end gap-3">
        <Button variante="secundario" onClick={aoConcluir}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvar.isPending}>
          Salvar
        </Button>
      </div>
    </form>
  );
}
