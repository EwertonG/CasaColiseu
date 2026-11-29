import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { hojeSaoPaulo, tarefaSchema, type Tarefa, type TarefaInput } from '@casacoliseu/shared';
import { Button, Input, Select } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { useMoradores } from '../moradores/api';
import { useExcluirTarefa, useSalvarTarefa } from './api';

type FormTarefaProps = {
  tarefa?: Tarefa;
  aoConcluir: (prazo?: string) => void;
};

export function FormTarefa({ tarefa, aoConcluir }: FormTarefaProps) {
  const salvar = useSalvarTarefa();
  const excluir = useExcluirTarefa();
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const { data: moradores } = useMoradores();
  const ativos = moradores?.filter((m) => m.ativo || m.id === tarefa?.responsavel.id) ?? [];

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<TarefaInput>({
    resolver: zodResolver(tarefaSchema),
    defaultValues: {
      titulo: tarefa?.titulo ?? '',
      responsavelId: tarefa?.responsavel.id ?? '',
      prazo: tarefa?.prazo ?? hojeSaoPaulo(),
    },
  });

  const enviar = handleSubmit((dados) =>
    salvar.mutate(
      { id: tarefa?.id, dados },
      {
        onSuccess: ({ tarefa }) => aoConcluir(tarefa.prazo),
        onError: (erro) => {
          if (!(erro instanceof ApiError)) return;
          for (const { campo, mensagem } of erro.campos) {
            setError(campo as keyof TarefaInput, { message: mensagem });
          }
        },
      },
    ),
  );

  const erro = salvar.error ?? excluir.error;
  const erroGeral = erro instanceof ApiError && erro.campos.length > 0 ? null : erro?.message;

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Input
        id="tarefa-titulo"
        label="Tarefa"
        placeholder="ex.: Limpar a cozinha"
        erro={errors.titulo?.message}
        {...register('titulo')}
      />
      <Select
        id="tarefa-responsavel"
        label="Responsável"
        erro={errors.responsavelId?.message}
        {...register('responsavelId')}
      >
        <option value="">Escolha um morador</option>
        {ativos.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nome}
          </option>
        ))}
      </Select>
      <Input
        id="tarefa-prazo"
        label="Prazo"
        type="date"
        erro={errors.prazo?.message}
        {...register('prazo')}
      />

      {erroGeral && (
        <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
          {erroGeral}
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-end gap-3">
        {tarefa &&
          (confirmandoExclusao ? (
            <Button
              variante="perigo"
              className="mr-auto"
              disabled={excluir.isPending}
              onClick={() => excluir.mutate(tarefa.id, { onSuccess: () => aoConcluir() })}
            >
              {excluir.isPending ? 'Excluindo...' : 'Confirmar exclusão'}
            </Button>
          ) : (
            <Button
              variante="link"
              className="mr-auto text-perigo"
              onClick={() => setConfirmandoExclusao(true)}
            >
              Excluir tarefa
            </Button>
          ))}
        <Button variante="secundario" onClick={() => aoConcluir()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando...' : tarefa ? 'Salvar' : 'Criar tarefa'}
        </Button>
      </div>
    </form>
  );
}
