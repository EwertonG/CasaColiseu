import { useNavigate } from 'react-router';
import { Badge, Button, Card, CardHeader } from '../../components/ui';
import { reais } from '../../lib/dinheiro';
import { nomeDoMes, type AnoMes } from '../../lib/meses';
import { useSessao } from '../auth/useSessao';
import { useMes } from './api';

export function CardSaldo({ mes }: { mes: AnoMes }) {
  const { usuario } = useSessao();
  const navigate = useNavigate();
  const { data, isPending } = useMes(mes);
  const nome = nomeDoMes(mes.mes);

  const meu = data?.resultado.moradores.find((m) => m.moradorId === usuario?.id);
  const acertado = Boolean(usuario && data?.acertados.includes(usuario.id));
  const semContas = data && data.status === 'NAO_INICIADO' && !meu?.debito && !meu?.credito;
  const progresso =
    acertado || !meu
      ? 100
      : meu.debito === 0
        ? 100
        : Math.min(100, Math.round((meu.credito / meu.debito) * 100));

  return (
    <Card escuro>
      <CardHeader titulo={`Seu saldo em ${nome}`} />
      {isPending ? (
        <p className="text-creme/70">Carregando...</p>
      ) : semContas || !meu ? (
        <p className="text-sm text-creme/80">As contas de {nome} ainda não foram lançadas.</p>
      ) : (
        <>
          <p className="text-4xl text-amarelo">{reais(Math.abs(meu.saldo))}</p>
          <p className="mt-2 text-sm text-creme/80">
            {meu.saldo > 0 &&
              `a pagar à república via Pix. Seu débito é ${reais(meu.debito)}; você pagou ${reais(meu.credito)} em gastos.`}
            {meu.saldo < 0 &&
              `a receber da república. Você pagou ${reais(meu.credito)} em gastos e seu débito é ${reais(meu.debito)}.`}
            {meu.saldo === 0 && 'Você está em dia com a república.'}
          </p>
          {acertado && (
            <Badge tom="sucesso" className="mt-3">
              Conta acertada
            </Badge>
          )}
          <div
            role="progressbar"
            aria-label="Quanto do seu débito já foi coberto"
            aria-valuenow={progresso}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-creme/20"
          >
            <div className="h-full rounded-full bg-amarelo" style={{ width: `${progresso}%` }} />
          </div>
        </>
      )}
      <Button
        variante="destaque"
        tamanho="sm"
        larguraTotal
        className="mt-4"
        onClick={() => navigate(`/contas/${mes.ano}/${mes.mes}`)}
      >
        Ver conta de {nome}
      </Button>
    </Card>
  );
}
