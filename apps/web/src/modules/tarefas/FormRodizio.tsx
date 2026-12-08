import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { rodizioSchema, type ConfigRodizio, type TarefaFixa } from '@casacoliseu/shared';
import { Button, IconButton, Input } from '../../components/ui';
import { cn } from '../../lib/cn';
import { diaMes } from '../../lib/datas';
import { useMoradoresAtivos } from '../contas/api';
import { useSalvarRodizio } from './api';

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

type FormRodizioProps = { config: ConfigRodizio; aoConcluir: () => void };

export function FormRodizio({ config, aoConcluir }: FormRodizioProps) {
  const salvar = useSalvarRodizio();
  const { data: ativos = [] } = useMoradoresAtivos();
  const [tarefas, setTarefas] = useState<TarefaFixa[]>(
    config.tarefas.length ? config.tarefas : [{ titulo: '', diasSemana: [] }],
  );
  const [ordem, setOrdem] = useState<string[]>(config.ordem.map((m) => m.id));
  const [erro, setErro] = useState<string | null>(null);

  const nomes = new Map(ativos.map((m) => [m.id, m.nome]));
  const ordemAtiva = ordem.filter((id) => nomes.has(id));
  const fora = ativos.filter((m) => !ordem.includes(m.id));

  const mudarTarefa = (i: number, mudanca: Partial<TarefaFixa>) =>
    setTarefas((lista) => lista.map((t, j) => (j === i ? { ...t, ...mudanca } : t)));

  const alternarDia = (i: number, dia: number) => {
    const dias = tarefas[i].diasSemana;
    mudarTarefa(i, {
      diasSemana: dias.includes(dia) ? dias.filter((d) => d !== dia) : [...dias, dia].sort(),
    });
  };

  const mover = (i: number, passo: number) =>
    setOrdem(() => {
      const lista = [...ordemAtiva];
      const [item] = lista.splice(i, 1);
      lista.splice(i + passo, 0, item);
      return lista;
    });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const validado = rodizioSchema.safeParse({ tarefas, ordem: ordemAtiva });
    if (!validado.success) return setErro(validado.error.issues[0].message);
    setErro(null);
    salvar.mutate(validado.data, { onSuccess: aoConcluir });
  };

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      <p className="text-sm text-texto-suave">
        A cada semana, todos andam uma casa na lista de tarefas. Mudanças valem a partir da próxima
        segunda
        {config.valeAPartirDe ? ` (hoje valendo desde ${diaMes(config.valeAPartirDe)})` : ''}.
      </p>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-[15px] font-medium">Tarefas fixas</legend>
        {tarefas.map((tarefa, i) => (
          <div key={i} className="rounded-lg border border-borda p-3">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  id={`rodizio-tarefa-${i}`}
                  placeholder="ex.: Lavar o banheiro"
                  aria-label={`Tarefa ${i + 1}`}
                  value={tarefa.titulo}
                  onChange={(e) => mudarTarefa(i, { titulo: e.target.value })}
                />
              </div>
              <IconButton
                rotulo={`Remover tarefa ${i + 1}`}
                variante="perigo"
                onClick={() => setTarefas((lista) => lista.filter((_, j) => j !== i))}
              >
                <Trash2 />
              </IconButton>
            </div>
            <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Dias da tarefa">
              {DIAS.map((nome, d) => {
                const marcado = tarefa.diasSemana.includes(d + 1);
                return (
                  <button
                    key={nome}
                    type="button"
                    aria-pressed={marcado}
                    onClick={() => alternarDia(i, d + 1)}
                    className={cn(
                      'h-8 rounded-lg border px-2 text-sm',
                      marcado ? 'border-tinta bg-tinta text-creme' : 'border-borda-forte bg-white',
                    )}
                  >
                    {nome}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <Button
          variante="secundario"
          tamanho="sm"
          onClick={() => setTarefas((lista) => [...lista, { titulo: '', diasSemana: [] }])}
        >
          Adicionar tarefa fixa
        </Button>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-[15px] font-medium">Ordem dos moradores</legend>
        <ol className="divide-y divide-borda rounded-lg border border-borda-forte">
          {ordemAtiva.map((id, i) => (
            <li key={id} className="flex items-center gap-2 px-3 py-2">
              <span className="w-5 text-sm text-texto-suave">{i + 1}.</span>
              <span className="flex-1">{nomes.get(id)}</span>
              <IconButton
                rotulo={`Subir ${nomes.get(id)}`}
                disabled={i === 0}
                onClick={() => mover(i, -1)}
              >
                <ChevronUp />
              </IconButton>
              <IconButton
                rotulo={`Descer ${nomes.get(id)}`}
                disabled={i === ordemAtiva.length - 1}
                onClick={() => mover(i, 1)}
              >
                <ChevronDown />
              </IconButton>
              <IconButton
                rotulo={`Tirar ${nomes.get(id)} do rodízio`}
                onClick={() => setOrdem(ordemAtiva.filter((x) => x !== id))}
              >
                <Trash2 />
              </IconButton>
            </li>
          ))}
          {ordemAtiva.length === 0 && (
            <li className="px-3 py-2 text-sm text-texto-suave">Ninguém no rodízio.</li>
          )}
        </ol>
        {fora.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {fora.map((m) => (
              <Button
                key={m.id}
                variante="secundario"
                tamanho="sm"
                onClick={() => setOrdem([...ordemAtiva, m.id])}
              >
                + {m.nome}
              </Button>
            ))}
          </div>
        )}
      </fieldset>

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
          {salvar.isPending ? 'Salvando...' : 'Salvar rodízio'}
        </Button>
      </div>
    </form>
  );
}
