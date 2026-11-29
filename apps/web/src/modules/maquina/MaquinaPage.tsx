import { hojeSaoPaulo, type DiaEscala } from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader } from '../../components/ui';
import { cn } from '../../lib/cn';
import { useSessao } from '../auth/useSessao';
import { useEscalaSemana } from './api';

const rotuloCurto: Record<number, string> = {
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
  7: 'Dom',
};

const rotuloLongo: Record<number, string> = {
  1: 'segunda-feira',
  2: 'terça-feira',
  3: 'quarta-feira',
  4: 'quinta-feira',
  5: 'sexta-feira',
  6: 'sábado',
  7: 'domingo',
};

function formatarDiaMes(dataIso: string) {
  const [, mes, dia] = dataIso.split('-');
  return `${dia}/${mes}`;
}

function listarTextos(itens: string[]) {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

export function MaquinaPage() {
  const { usuario } = useSessao();
  const { data: escala, isPending, error, refetch } = useEscalaSemana();
  const hoje = hojeSaoPaulo();

  const meusDias =
    escala?.dias.filter((dia) => dia.moradores.some((m) => m.id === usuario?.id)) ?? [];

  const subtitulo = escala
    ? `Semana de ${formatarDiaMes(escala.inicio)} a ${formatarDiaMes(escala.fim)} · ${
        meusDias.length > 0
          ? `sua vez é ${listarTextos(
              meusDias.map((d) => `${rotuloLongo[d.diaSemana]}, ${formatarDiaMes(d.data)}`),
            )}`
          : 'você não tem dia nesta semana'
      }`
    : 'Carregando semana...';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-sans text-3xl font-semibold">Máquina de lavar</h1>
          <p className="mt-1 text-texto-suave">{subtitulo}</p>
        </div>
      </header>

      <Card>
        <CardHeader titulo="Escala da semana" lateral="Seu dia em amarelo" />

        {isPending && <p className="py-6 text-texto-suave">Carregando escala...</p>}

        {error && (
          <div className="flex items-center gap-3 py-6 text-perigo">
            <p>{error.message}</p>
            <Button variante="secundario" tamanho="sm" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}

        {escala && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
            {escala.dias.map((dia) => (
              <CardDia
                key={dia.data}
                dia={dia}
                ehHoje={dia.data === hoje}
                usuarioId={usuario?.id}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

type CardDiaProps = {
  dia: DiaEscala;
  ehHoje: boolean;
  usuarioId?: string;
};

function CardDia({ dia, ehHoje, usuarioId }: CardDiaProps) {
  const ehSeuDia = Boolean(usuarioId && dia.moradores.some((m) => m.id === usuarioId));
  const nomes = dia.moradores.map((m) => (m.id === usuarioId ? `${m.nome} (você)` : m.nome));

  return (
    <div
      className={cn(
        'flex min-h-28 flex-col justify-between rounded-xl p-3.5 transition',
        ehSeuDia ? 'bg-amarelo text-tinta' : 'bg-creme/50',
        ehHoje
          ? 'border-2 border-tinta'
          : ehSeuDia
            ? 'border border-amarelo-escuro/40'
            : 'border border-borda',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">
          {rotuloCurto[dia.diaSemana]} · {formatarDiaMes(dia.data)}
        </span>
        {ehHoje && <Badge className="px-2 py-0 text-xs">Hoje</Badge>}
      </div>

      <p
        className={cn(
          'mt-3 text-sm font-medium',
          nomes.length === 0 && 'font-normal text-texto-suave',
        )}
      >
        {nomes.length > 0 ? listarTextos(nomes) : 'Sem morador'}
      </p>
    </div>
  );
}
