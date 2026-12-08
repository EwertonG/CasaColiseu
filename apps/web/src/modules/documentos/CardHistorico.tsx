import type { AcaoDocumento, HistoricoDocumentoItem } from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader } from '../../components/ui';
import { useHistoricoDocumentos } from './api';

const configuracaoBadge: Record<
  AcaoDocumento,
  { rotulo: string; tom: 'sucesso' | 'neutro' | 'aviso' | 'perigo' }
> = {
  ENVIADO: { rotulo: 'Enviado', tom: 'sucesso' },
  RENOMEADO: { rotulo: 'Renomeado', tom: 'neutro' },
  MOVIDO: { rotulo: 'Movido', tom: 'aviso' },
  EXCLUIDO: { rotulo: 'Excluído', tom: 'perigo' },
};

const formatoDataHora = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function CardHistorico() {
  const { data: historico, isPending, error, refetch } = useHistoricoDocumentos();
  const registros = historico ?? [];

  return (
    <Card>
      <CardHeader
        titulo="Histórico de alterações"
        lateral={
          historico
            ? `${registros.length} ${registros.length === 1 ? 'registro' : 'registros'}`
            : undefined
        }
      />

      {isPending && <p className="py-4 text-sm text-texto-suave">Carregando histórico...</p>}

      {error && (
        <div className="flex items-center gap-3 py-4 text-perigo">
          <p>{error.message}</p>
          <Button variante="secundario" tamanho="sm" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {historico && registros.length === 0 && (
        <p className="border-t border-borda py-4 text-sm text-texto-suave">
          Nenhuma alteração registrada ainda.
        </p>
      )}

      {historico && registros.length > 0 && (
        <ul className="divide-y divide-borda border-t border-borda">
          {registros.map((item) => (
            <LinhaHistorico key={item.id} item={item} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function LinhaHistorico({ item }: { item: HistoricoDocumentoItem }) {
  const badge = configuracaoBadge[item.acao];

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate text-[15px] font-medium">{item.nomeDocumento}</p>
        <p className="text-sm text-texto-suave">
          {item.detalhe ? `${item.detalhe} · ` : ''}por {item.usuario.nome}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Badge tom={badge.tom}>{badge.rotulo}</Badge>
        <span className="text-xs text-texto-suave">
          {formatoDataHora.format(new Date(item.createdAt))}
        </span>
      </div>
    </li>
  );
}
