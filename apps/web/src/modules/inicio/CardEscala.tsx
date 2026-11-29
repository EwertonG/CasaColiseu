import { useNavigate } from 'react-router';
import type { EscalaSemana } from '@casacoliseu/shared';
import { Button, Card, CardHeader } from '../../components/ui';
import { cn } from '../../lib/cn';
import { diaMes } from '../../lib/datas';

const rotuloCurto: Record<number, string> = {
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
  7: 'Dom',
};

function listarNomes(nomes: string[]) {
  if (nomes.length <= 1) return nomes.join('');
  return `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
}

type CardEscalaProps = {
  usuarioId: string;
  hoje: string;
  escala?: EscalaSemana;
  carregando: boolean;
  erro?: Error | null;
  aoTentarDeNovo: () => void;
};

export function CardEscala({
  usuarioId,
  hoje,
  escala,
  carregando,
  erro,
  aoTentarDeNovo,
}: CardEscalaProps) {
  const navigate = useNavigate();

  const lateral = escala ? `Semana de ${diaMes(escala.inicio)} a ${diaMes(escala.fim)}` : undefined;

  return (
    <Card>
      <CardHeader titulo="Quem lava em cada dia" lateral={lateral} />

      {carregando ? (
        <p className="py-4 text-texto-suave">Carregando...</p>
      ) : erro ? (
        <div className="flex flex-wrap items-center gap-3 py-4 text-perigo">
          <p>{erro.message}</p>
          <Button variante="secundario" tamanho="sm" onClick={aoTentarDeNovo}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        escala && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {escala.dias.map((dia) => {
              const ehHoje = dia.data === hoje;
              const ehSeuDia = dia.moradores.some((m) => m.id === usuarioId);
              const ordenados = ehSeuDia
                ? [
                    ...dia.moradores.filter((m) => m.id === usuarioId),
                    ...dia.moradores.filter((m) => m.id !== usuarioId),
                  ]
                : dia.moradores;
              const nomes = ordenados.map((m) => (m.id === usuarioId ? 'Você' : m.nome));

              return (
                <div
                  key={dia.data}
                  className={cn(
                    'flex min-h-24 flex-col justify-between rounded-xl p-3',
                    ehSeuDia ? 'bg-amarelo text-tinta' : 'bg-creme/50',
                    ehHoje
                      ? 'border-2 border-tinta'
                      : ehSeuDia
                        ? 'border border-amarelo-escuro/40'
                        : 'border border-borda',
                  )}
                >
                  <div>
                    <p
                      className={cn(
                        'text-xs',
                        ehHoje
                          ? 'font-bold text-tinta'
                          : ehSeuDia
                            ? 'font-medium text-tinta/80'
                            : 'text-texto-suave',
                      )}
                    >
                      {rotuloCurto[dia.diaSemana]} {diaMes(dia.data)}
                    </p>
                    <p
                      className={cn(
                        'mt-1.5 text-sm font-semibold',
                        nomes.length === 0 && !ehSeuDia && 'font-normal text-texto-suave',
                      )}
                    >
                      {nomes.length > 0 ? listarNomes(nomes) : '—'}
                    </p>
                  </div>

                  {ehHoje && (
                    <span className="mt-2 inline-block w-fit rounded-full bg-tinta px-2.5 py-0.5 text-xs font-medium text-creme">
                      Hoje
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      <Button variante="link" className="mt-4" onClick={() => navigate('/maquina')}>
        Ver escala ou trocar dia
      </Button>
    </Card>
  );
}
