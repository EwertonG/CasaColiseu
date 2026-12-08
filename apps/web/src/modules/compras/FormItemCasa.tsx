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
      quantidade: item?.quantidade ?? 0,
      unidade: item?.unidade ?? 'unidade',
      minimo: item?.minimo ?? 1,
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

      <div className="grid gap-4 sm:grid-cols-3">
        <Input
          id="item-quantidade"
          label="Quantidade"
          type="number"
          min={0}
          inputMode="numeric"
          erro={errors.quantidade?.message}
          {...register('quantidade', { valueAsNumber: true })}
        />
        <Input
          id="item-unidade"
          label="Unidade"
          placeholder="ex.: pacotes, rolos"
          erro={errors.unidade?.message}
          {...register('unidade')}
        />
        <Input
          id="item-minimo"
          label="Mínimo"
          type="number"
          min={0}
          inputMode="numeric"
          erro={errors.minimo?.message}
          {...register('minimo', { valueAsNumber: true })}
        />
      </div>
      <p className="-mt-2 text-sm text-texto-suave">
        Abaixo do mínimo o item aparece como acabando; com zero, vai para a lista do mercado.
      </p>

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
