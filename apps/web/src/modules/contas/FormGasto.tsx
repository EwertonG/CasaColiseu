import { useMemo, useState, type FormEvent } from 'react';
import { dividirEmCotas, notinhaSchema, type Notinha } from '@casacoliseu/shared';
import { Button, Input, Select } from '../../components/ui';
import { estiloCampo } from '../../components/ui/Field';
import { ApiError } from '../../lib/api';
import { cn } from '../../lib/cn';
import { centavosParaTexto, reais, textoParaCentavos } from '../../lib/dinheiro';
import { hojeNoBrasil } from '../../lib/meses';
import { useSessao } from '../auth/useSessao';
import { useMoradoresAtivos, useSalvarNotinha } from './api';

type FormGastoProps = {
  notinha?: Notinha;
  aoConcluir: () => void;
};

const CAIXINHA = 'caixinha';

export function FormGasto({ notinha, aoConcluir }: FormGastoProps) {
  const { usuario, ehAdmin } = useSessao();
  const { data: moradores = [] } = useMoradoresAtivos();
  const salvar = useSalvarNotinha();

  const [descricao, setDescricao] = useState(notinha?.descricao ?? '');
  const [valorTexto, setValorTexto] = useState(centavosParaTexto(notinha?.valor));
  const [data, setData] = useState(notinha?.data ?? hojeNoBrasil());
  const [pagador, setPagador] = useState(
    notinha?.pagaPelaCaixinha ? CAIXINHA : (notinha?.pagador?.id ?? usuario?.id ?? ''),
  );
  const [cotas, setCotas] = useState<Record<string, number>>(() =>
    Object.fromEntries((notinha?.participantes ?? []).map((p) => [p.moradorId, p.cotas])),
  );
  const [convidados, setConvidados] = useState(notinha?.convidados ?? 0);
  const [observacao, setObservacao] = useState(notinha?.observacaoConvidados ?? '');
  const [parcelas, setParcelas] = useState(notinha?.parcelas ?? 1);
  const [erros, setErros] = useState<Record<string, string>>({});

  const valor = textoParaCentavos(valorTexto);
  const limparErro = (campo: string) =>
    setErros((atual) => {
      if (!atual[campo]) return atual;
      const resto = { ...atual };
      delete resto[campo];
      return resto;
    });
  const pelaCaixinha = ehAdmin && pagador === CAIXINHA;
  const participantes = Object.entries(cotas).map(([moradorId, c]) => ({ moradorId, cotas: c }));

  const previa = useMemo(() => {
    const totalCotas = participantes.reduce((s, p) => s + p.cotas, 0) + convidados;
    if (!valor || totalCotas === 0) return null;
    const porParcela = dividirEmCotas(valor, Array(parcelas).fill(1))[0];
    const partes = dividirEmCotas(porParcela, [...participantes.map((p) => p.cotas), convidados]);
    const minha = participantes.findIndex((p) => p.moradorId === usuario?.id);
    return {
      porCota: Math.floor(porParcela / totalCotas),
      minha: minha >= 0 ? partes[minha] : null,
      convidados: partes.at(-1) ?? 0,
      porParcela,
    };
  }, [valor, participantes, convidados, parcelas, usuario?.id]);

  const alternar = (id: string) => {
    limparErro('participantes');
    setCotas((atual) => {
      const novo = { ...atual };
      if (novo[id]) delete novo[id];
      else novo[id] = 1;
      return novo;
    });
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const dados = {
      descricao,
      valor: valor ?? 0,
      data,
      pagadorId: ehAdmin && !pelaCaixinha ? pagador || null : null,
      pagaPelaCaixinha: pelaCaixinha,
      participantes,
      convidados,
      observacaoConvidados: convidados > 0 ? observacao : null,
      parcelas,
    };
    const validado = notinhaSchema.safeParse(dados);
    const novosErros: Record<string, string> = {};
    if (valor === null) novosErros.valor = 'Informe um valor como 45,90.';
    if (!validado.success) {
      for (const issue of validado.error.issues) {
        const campo = String(issue.path[0] ?? 'geral');
        novosErros[campo] ??= issue.message;
      }
    }
    if (ehAdmin && !pelaCaixinha && !pagador) novosErros.pagadorId = 'Escolha quem pagou.';
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    salvar.mutate(
      { id: notinha?.id, dados },
      {
        onSuccess: aoConcluir,
        onError: (erro) => {
          if (!(erro instanceof ApiError)) return;
          setErros(Object.fromEntries(erro.campos.map((c) => [c.campo, c.mensagem])));
        },
      },
    );
  };

  const erroGeral =
    salvar.error instanceof ApiError && salvar.error.campos.length > 0
      ? null
      : salvar.error?.message;

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Input
        id="gasto-descricao"
        label="O que foi comprado"
        placeholder="ex.: Carnes do churrasco"
        value={descricao}
        onChange={(e) => {
          setDescricao(e.target.value);
          limparErro('descricao');
        }}
        erro={erros.descricao}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="gasto-valor"
          label="Valor total (R$)"
          inputMode="decimal"
          placeholder="0,00"
          value={valorTexto}
          onChange={(e) => {
            setValorTexto(e.target.value);
            limparErro('valor');
          }}
          erro={erros.valor}
        />
        <Input
          id="gasto-data"
          label="Data da compra"
          type="date"
          value={data}
          onChange={(e) => setData(e.target.value)}
          erro={erros.data}
        />
      </div>

      {ehAdmin && (
        <Select
          id="gasto-pagador"
          label="Quem pagou"
          value={pagador}
          onChange={(e) => {
            setPagador(e.target.value);
            limparErro('pagadorId');
          }}
          erro={erros.pagadorId}
        >
          <option value="">Escolha</option>
          {moradores.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
          <option value={CAIXINHA}>Caixinha da casa</option>
        </Select>
      )}

      <fieldset>
        <legend className="mb-2 flex w-full items-center justify-between text-[15px] font-medium">
          Quem divide
          <span className="flex gap-3 text-sm font-normal">
            <button
              type="button"
              className="underline"
              onClick={() => {
                setCotas(Object.fromEntries(moradores.map((m) => [m.id, 1])));
                limparErro('participantes');
              }}
            >
              Todos
            </button>
            <button type="button" className="underline" onClick={() => setCotas({})}>
              Ninguém
            </button>
          </span>
        </legend>
        <ul className="max-h-56 divide-y divide-borda overflow-y-auto rounded-lg border border-borda-forte">
          {moradores.map((m) => {
            const marcado = Boolean(cotas[m.id]);
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <label className="flex flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-4 accent-tinta"
                    checked={marcado}
                    onChange={() => alternar(m.id)}
                  />
                  {m.nome}
                  {m.id === usuario?.id && ' (você)'}
                </label>
                {marcado && (
                  <select
                    aria-label={`Cotas de ${m.nome}`}
                    className="h-8 rounded-lg border border-borda-forte bg-white px-2 text-sm focus:border-tinta focus:outline-none"
                    value={cotas[m.id]}
                    onChange={(e) =>
                      setCotas((atual) => ({ ...atual, [m.id]: Number(e.target.value) }))
                    }
                  >
                    <option value={1}>1 cota</option>
                    <option value={2}>2 cotas</option>
                    <option value={3}>3 cotas</option>
                  </select>
                )}
              </li>
            );
          })}
        </ul>
        {erros.participantes && <p className="mt-2 text-sm text-perigo">{erros.participantes}</p>}
        {pelaCaixinha && participantes.length === 0 && (
          <p className="mt-2 text-sm text-texto-suave">
            Sem ninguém marcado, o gasto só sai do saldo da caixinha.
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id="gasto-convidados"
          label="Convidados de fora"
          type="number"
          min={0}
          max={50}
          value={convidados}
          onChange={(e) => setConvidados(Math.max(0, Number(e.target.value) || 0))}
          erro={erros.convidados}
        />
        <Input
          id="gasto-parcelas"
          label="Parcelas (meses)"
          type="number"
          min={1}
          max={24}
          value={parcelas}
          onChange={(e) => setParcelas(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
          erro={erros.parcelas}
        />
      </div>
      {convidados > 0 && (
        <div className="flex flex-col gap-2">
          <label htmlFor="gasto-observacao" className="text-[15px] font-medium">
            Quem são os convidados
          </label>
          <textarea
            id="gasto-observacao"
            rows={2}
            placeholder="ex.: Primo do Fulano e duas amigas da faculdade"
            className={cn(estiloCampo, 'h-auto py-2')}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
          />
          {erros.observacaoConvidados && (
            <p className="text-sm text-perigo">{erros.observacaoConvidados}</p>
          )}
        </div>
      )}

      {previa && (
        <p className="rounded-lg bg-creme px-3 py-2 text-sm">
          {parcelas > 1 && `${parcelas} parcelas de ${reais(previa.porParcela)} · `}
          Cada cota sai por cerca de {reais(previa.porCota)}
          {previa.minha !== null && ` · sua parte: ${reais(previa.minha)}`}
          {convidados > 0 && ` · convidados pagam ${reais(previa.convidados)}`}
          {parcelas > 1 && ' por mês'}.
        </p>
      )}

      {!ehAdmin && !notinha && (
        <p className="text-sm text-texto-suave">
          O gasto entra na conta depois que o administrador aprovar.
        </p>
      )}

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
          {salvar.isPending
            ? 'Salvando...'
            : notinha
              ? 'Salvar'
              : ehAdmin
                ? 'Lançar gasto'
                : 'Enviar para aprovação'}
        </Button>
      </div>
    </form>
  );
}
