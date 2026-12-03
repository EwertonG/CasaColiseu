import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { itemCasaSchema, type ItemCasa, type ItemCasaInput } from '@casacoliseu/shared';
import { Button, Input } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { useSalvarItemCasa } from './api';

type FormItemCasaProps = {
  item?: ItemCasa;
  aoConcluir: () => void;
};

export function FormItemCasa({ item, aoConcluir }: FormItemCasaProps) {
  const salvar = useSalvarItemCasa();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ItemCasaInput>({
    resolver: zodResolver(itemCasaSchema),
    defaultValues: {
      nome: item?.nome ?? '',
    },
  });

  const enviar = handleSubmit((dados) =>
    salvar.mutate(
      { id: item?.id, dados },
      {
        onSuccess: () => aoConcluir(),
        onError: (erro) => {
          if (!(erro instanceof ApiError)) return;
          for (const { campo, mensagem } of erro.campos) {
            setError(campo as keyof ItemCasaInput, { message: mensagem });
          }
        },
      },
    ),
  );

  const erroGeral =
    salvar.error instanceof ApiError && salvar.error.campos.length > 0
      ? null
      : salvar.error?.message;

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Input
        id="item-nome"
        label="Nome do item"
        placeholder="ex.: Café, Papel higiênico, Detergente"
        erro={errors.nome?.message}
        {...register('nome')}
      />

      {erroGeral && (
        <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
          {erroGeral}
        </p>
      )}

      <div className="mt-2 flex justify-end gap-3">
        <Button variante="secundario" onClick={aoConcluir}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando...' : item ? 'Salvar' : 'Adicionar'}
        </Button>
      </div>
    </form>
  );
}
