import { useMemo, useState, type FormEvent } from 'react';
import {
  calcularFechamento,
  ErroFechamento,
  NOMES_CONTA_FIXA,
  type ContaFixaDoMes,
} from '@casacoliseu/shared';
import { Button, Input } from '../../components/ui';
import { centavosParaTexto, reais, textoParaCentavos } from '../../lib/dinheiro';
import type { AnoMes } from '../../lib/meses';
import { useMoradoresAtivos, useSalvarContaFixa } from './api';

type FormContaFixaProps = {
  periodo: AnoMes;
  conta: ContaFixaDoMes;
  aoConcluir: () => void;
};

export function FormContaFixa({ periodo, conta, aoConcluir }: FormContaFixaProps) {
  const { data: moradores = [] } = useMoradoresAtivos();
  const salvar = useSalvarContaFixa(periodo);
  const aluguel = conta.tipo === 'ALUGUEL';

  const [valorTexto, setValorTexto] = useState(conta.lancada ? centavosParaTexto(conta.valor) : '');
  const [marcados, setMarcados] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      conta.participantes.map((p) => [p.moradorId, centavosParaTexto(p.valorFixo)]),
    ),
  );
  const [erro, setErro] = useState<string | null>(null);

  const valor = textoParaCentavos(valorTexto);
  const participantes = Object.entries(marcados).map(([moradorId, fixo]) => ({
    moradorId,
    valorFixo: aluguel && fixo.trim() ? textoParaCentavos(fixo) : null,
  }));
  const fixoInvalido = participantes.some(
    (p, i) => aluguel && Object.values(marcados)[i].trim() && p.valorFixo === null,
  );

  const previa = useMemo(() => {
    if (valor === null || fixoInvalido) return null;
    try {
      const r = calcularFechamento({
        moradores: participantes.map((p) => p.moradorId),
        contasFixas: [{ tipo: conta.tipo, valor, participantes }],
        notinhas: [],
      });
      return {
        linhas: r.moradores.map((m) => [m.moradorId, m.contasFixas[conta.tipo]]),
        erro: null,
      };
    } catch (e) {
      return { linhas: [], erro: e instanceof ErroFechamento ? e.message : 'Valores inválidos.' };
    }
  }, [valor, participantes, fixoInvalido, conta.tipo]);

  const nomes = new Map(moradores.map((m) => [m.id, m.nome]));

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (valor === null) return setErro('Informe um valor como 530,41.');
    if (fixoInvalido) return setErro('Confira os valores fixos.');
    if (previa?.erro) return setErro(previa.erro);
    setErro(null);
    salvar.mutate(
      {
        tipo: conta.tipo,
        dados: {
          valor,
          participantes: participantes.map((p) => ({
            moradorId: p.moradorId,
            valorFixo: p.valorFixo,
          })),
        },
      },
      { onSuccess: aoConcluir },
    );
  };

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Input
        id="conta-valor"
        label={`Valor da conta de ${NOMES_CONTA_FIXA[conta.tipo].toLowerCase()} (R$)`}
        inputMode="decimal"
        placeholder="0,00"
        value={valorTexto}
        onChange={(e) => setValorTexto(e.target.value)}
      />

      <fieldset>
        <legend className="mb-2 flex w-full items-center justify-between text-[15px] font-medium">
          Quem divide
          <span className="flex gap-3 text-sm font-normal">
            <button
              type="button"
              className="underline"
              onClick={() => setMarcados(Object.fromEntries(moradores.map((m) => [m.id, ''])))}
            >
              Todos
            </button>
            <button type="button" className="underline" onClick={() => setMarcados({})}>
              Ninguém
            </button>
          </span>
        </legend>
        <ul className="max-h-64 divide-y divide-borda overflow-y-auto rounded-lg border border-borda-forte">
          {moradores.map((m) => {
            const marcado = m.id in marcados;
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <label className="flex flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-4 accent-tinta"
                    checked={marcado}
                    onChange={() =>
                      setMarcados((atual) => {
                        const novo = { ...atual };
                        if (marcado) delete novo[m.id];
                        else novo[m.id] = '';
                        return novo;
                      })
                    }
                  />
                  {m.nome}
                </label>
                {aluguel && marcado && (
                  <input
                    aria-label={`Valor fixo de ${m.nome}`}
                    inputMode="decimal"
                    placeholder="valor fixo"
                    className="h-8 w-28 rounded-lg border border-borda-forte bg-white px-2 text-right text-sm focus:border-tinta focus:outline-none"
                    value={marcados[m.id]}
                    onChange={(e) => setMarcados((atual) => ({ ...atual, [m.id]: e.target.value }))}
                  />
                )}
              </li>
            );
          })}
        </ul>
        {aluguel && (
          <p className="mt-2 text-sm text-texto-suave">
            Quem tiver valor fixo paga esse valor; o restante é dividido entre os demais.
          </p>
        )}
      </fieldset>

      {previa && previa.linhas.length > 0 && (
        <div className="rounded-lg bg-creme px-3 py-2 text-sm">
          <p className="mb-1 font-medium">Cada um paga</p>
          <ul className="grid gap-x-4 sm:grid-cols-2">
            {previa.linhas.map(([id, parte]) => (
              <li key={id} className="flex justify-between">
                <span>{nomes.get(id as string)}</span>
                <span>{reais(parte as number)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(erro ?? salvar.error?.message) && (
        <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
          {erro ?? salvar.error?.message}
        </p>
      )}

      <div className="flex justify-end gap-3">
        <Button variante="secundario" onClick={aoConcluir}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando...' : 'Salvar conta'}
        </Button>
      </div>
    </form>
  );
}
