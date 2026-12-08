import { useState, type FormEvent } from 'react';
import { redefinirSenhaSchema, type Morador } from '@casacoliseu/shared';
import { Button, Input } from '../../components/ui';
import { useRedefinirSenha } from './api';

type RedefinirSenhaProps = {
  morador: Morador;
  aoConcluir: () => void;
};

export function RedefinirSenha({ morador, aoConcluir }: RedefinirSenhaProps) {
  const redefinir = useRedefinirSenha();
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const validado = redefinirSenhaSchema.safeParse({ senha });
    if (!validado.success) return setErro(validado.error.issues[0].message);
    setErro(null);
    redefinir.mutate({ id: morador.id, dados: validado.data });
  };

  if (redefinir.isSuccess) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-[15px]">
          Senha redefinida. Passe a nova senha para {morador.nome}. O acesso é com o usuário{' '}
          <strong>{morador.usuario}</strong> e essa senha.
        </p>
        <div className="flex justify-end">
          <Button onClick={aoConcluir}>Fechar</Button>
        </div>
      </div>
    );
  }

  const mensagem = erro ?? redefinir.error?.message;

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <p className="text-[15px]">
        A senha antiga de {morador.nome} deixa de funcionar. Depois, passe a nova senha para essa
        pessoa.
      </p>
      <Input
        id="nova-senha"
        label="Nova senha"
        type="password"
        autoComplete="new-password"
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        erro={mensagem ?? undefined}
      />
      <div className="flex justify-end gap-3">
        <Button variante="secundario" onClick={aoConcluir}>
          Cancelar
        </Button>
        <Button type="submit" disabled={redefinir.isPending}>
          {redefinir.isPending ? 'Salvando...' : 'Redefinir senha'}
        </Button>
      </div>
    </form>
  );
}
