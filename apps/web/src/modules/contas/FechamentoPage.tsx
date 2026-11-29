import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ChevronLeft } from 'lucide-react';
import {
  NOMES_CONTA_FIXA,
  type ContaFixaDoMes,
  type FechamentoDoMes,
  type ResultadoMorador,
  type ResultadoNotinha,
} from '@casacoliseu/shared';
import { Badge, Button, Card, CardHeader, IconButton, Modal } from '../../components/ui';
import { cn } from '../../lib/cn';
import { reais } from '../../lib/dinheiro';
import { iconesAcao } from '../../lib/icones';
import { mesAtual, mesPorExtenso, somarMeses, type AnoMes } from '../../lib/meses';
import { useSessao } from '../auth/useSessao';
import { useFecharOuReabrir, useMarcarAcerto, useMes } from './api';
import { FormContaFixa } from './FormContaFixa';
import { CardPix } from './Pix';

function lerMes(params: { ano?: string; mes?: string }): AnoMes {
  const ano = Number(params.ano);
  const mes = Number(params.mes);
  if (Number.isInteger(ano) && Number.isInteger(mes) && mes >= 1 && mes <= 12) {
    return { ano, mes };
  }
  return mesAtual();
}

export function FechamentoPage() {
  const periodo = lerMes(useParams());
  const navigate = useNavigate();
  const { usuario, ehAdmin } = useSessao();
  const { data, isPending, error, refetch } = useMes(periodo);

  const irPara = (alvo: AnoMes) => navigate(`/contas/${alvo.ano}/${alvo.mes}`);
  const nomes = new Map(data?.moradores.map((m) => [m.id, m.nome]));
  const nomeDe = (id: string) => nomes.get(id) ?? 'Ex-morador';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium">
            <button type="button" className="underline" onClick={() => navigate('/contas')}>
              Contas
            </button>{' '}
            / Conta do mês
          </p>
          <h1 className="mt-3 flex flex-wrap items-center gap-3 font-sans text-3xl font-semibold">
            {mesPorExtenso(periodo)}
            {data && <BadgeStatus status={data.status} />}
          </h1>
          <p className="mt-1 text-texto-suave">
            Aluguel, contas da casa e gastos divididos entre os moradores.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ehAdmin && data && data.status !== 'NAO_INICIADO' && (
            <AcaoMes periodo={periodo} fechado={data.status === 'FECHADO'} />
          )}
          <NavegarMes periodo={periodo} aoMudar={irPara} />
        </div>
      </header>

      {isPending && <p className="text-texto-suave">Carregando a conta do mês...</p>}
      {error && (
        <div className="flex items-center gap-3 text-perigo">
          <p>{error.message}</p>
          <Button variante="secundario" tamanho="sm" onClick={() => refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {data && (
        <>
          <Card>
            <CardHeader
              titulo="Quanto cada um paga"
              lateral={`Total a pagar: ${reais(somaPositiva(data.resultado.moradores))}`}
            />
            <TabelaMoradores
              moradores={data.resultado.moradores}
              nomeDe={nomeDe}
              usuarioId={usuario?.id}
              colunaExtra={{
                titulo: 'Situação',
                celula: (m) => (
                  <Situacao
                    morador={m}
                    acertado={data.acertados.includes(m.moradorId)}
                    periodo={periodo}
                    podeMarcar={ehAdmin && data.status !== 'NAO_INICIADO'}
                    nome={nomeDe(m.moradorId)}
                  />
                ),
              }}
            />
          </Card>

          <div className="grid items-start gap-4 lg:grid-cols-[1fr_1fr]">
            <ContasFixas
              data={data}
              periodo={periodo}
              podeEditar={ehAdmin && data.status !== 'FECHADO'}
            />
            <Resumo data={data} />
          </div>

          <GastosDoMes notinhas={data.resultado.notinhas} nomeDe={nomeDe} usuarioId={usuario?.id} />
        </>
      )}
    </div>
  );
}

function somaPositiva(moradores: ResultadoMorador[]) {
  return moradores.reduce((soma, m) => soma + Math.max(0, m.saldo), 0);
}

function BadgeStatus({ status }: { status: FechamentoDoMes['status'] }) {
  if (status === 'FECHADO') return <Badge tom="sucesso">Fechado</Badge>;
  if (status === 'ABERTO') return <Badge tom="aviso">Em andamento</Badge>;
  return <Badge>Sem contas lançadas</Badge>;
}

function NavegarMes({ periodo, aoMudar }: { periodo: AnoMes; aoMudar: (m: AnoMes) => void }) {
  const { abrir: Proximo } = iconesAcao;
  const atual = mesAtual();
  const ehAtual = periodo.ano === atual.ano && periodo.mes === atual.mes;
  return (
    <div className="flex items-center gap-2">
      {!ehAtual && (
        <Button variante="link" tamanho="sm" onClick={() => aoMudar(atual)}>
          Mês atual
        </Button>
      )}
      <IconButton rotulo="Mês anterior" onClick={() => aoMudar(somarMeses(periodo, -1))}>
        <ChevronLeft />
      </IconButton>
      <IconButton rotulo="Próximo mês" onClick={() => aoMudar(somarMeses(periodo, 1))}>
        <Proximo />
      </IconButton>
    </div>
  );
}

type TabelaProps = {
  moradores: ResultadoMorador[];
  nomeDe: (id: string) => string;
  usuarioId?: string;
  colunaExtra?: { titulo: string; celula: (m: ResultadoMorador) => ReactNode };
};

function TabelaMoradores({ moradores, nomeDe, usuarioId, colunaExtra }: TabelaProps) {
  const visiveis = moradores.filter((m) => m.debito !== 0 || m.credito !== 0);
  if (visiveis.length === 0) {
    return (
      <p className="border-t border-borda py-4 text-texto-suave">Nada lançado neste mês ainda.</p>
    );
  }
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[640px] text-left text-[15px]">
        <thead className="text-sm text-texto-suave">
          <tr className="border-b border-borda">
            <th className="py-2 font-normal">Morador</th>
            <th className="py-2 text-right font-normal">Contas fixas</th>
            <th className="py-2 text-right font-normal">Gastos</th>
            <th className="py-2 text-right font-normal">Já pagou</th>
            <th className="py-2 text-right font-normal">Saldo</th>
            {colunaExtra && <th className="py-2 text-right font-normal">{colunaExtra.titulo}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-borda">
          {visiveis.map((m) => (
            <tr key={m.moradorId} className={cn(m.moradorId === usuarioId && 'bg-amarelo-claro')}>
              <td className="py-3 pl-1">
                {nomeDe(m.moradorId)}
                {m.moradorId === usuarioId && ' (você)'}
              </td>
              <td className="py-3 text-right">{reais(m.totalContasFixas)}</td>
              <td className="py-3 text-right">{reais(m.notinhas)}</td>
              <td className="py-3 text-right">{reais(m.credito)}</td>
              <td className={cn('py-3 text-right font-semibold', m.saldo < 0 && 'text-sucesso')}>
                {m.saldo < 0 ? `receber ${reais(-m.saldo)}` : reais(m.saldo)}
              </td>
              {colunaExtra && <td className="py-3 pr-1 text-right">{colunaExtra.celula(m)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type SituacaoProps = {
  morador: ResultadoMorador;
  acertado: boolean;
  periodo: AnoMes;
  podeMarcar: boolean;
  nome: string;
};

function Situacao({ morador, acertado, periodo, podeMarcar, nome }: SituacaoProps) {
  const marcar = useMarcarAcerto(periodo);
  const { concluir: Marcar, desfazer: Desmarcar } = iconesAcao;

  const badge = acertado ? (
    <Badge tom="sucesso">Acertado</Badge>
  ) : morador.saldo > 0 ? (
    <Badge tom="aviso">A pagar</Badge>
  ) : morador.saldo < 0 ? (
    <Badge>A receber</Badge>
  ) : (
    <Badge>Em dia</Badge>
  );

  return (
    <span className="inline-flex items-center justify-end gap-2">
      {badge}
      {podeMarcar && (
        <IconButton
          rotulo={acertado ? `Desfazer acerto de ${nome}` : `Marcar ${nome} como acertado`}
          disabled={marcar.isPending}
          onClick={() => marcar.mutate({ moradorId: morador.moradorId, acertado: !acertado })}
        >
          {acertado ? <Desmarcar /> : <Marcar />}
        </IconButton>
      )}
    </span>
  );
}

type ContasFixasProps = { data: FechamentoDoMes; periodo: AnoMes; podeEditar: boolean };

function ContasFixas({ data, periodo, podeEditar }: ContasFixasProps) {
  const [editando, setEditando] = useState<ContaFixaDoMes | null>(null);
  const { editar: Editar } = iconesAcao;
  return (
    <Card>
      <CardHeader titulo="Contas fixas" lateral={reais(data.resultado.totais.contasFixas)} />
      <ul className="divide-y divide-borda border-t border-borda">
        {data.contasFixas.map((conta) => (
          <li key={conta.tipo} className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-[15px] font-medium">{NOMES_CONTA_FIXA[conta.tipo]}</p>
              <p className="text-sm text-texto-suave">
                {conta.lancada
                  ? `Dividida entre ${conta.participantes.length} ${conta.participantes.length === 1 ? 'morador' : 'moradores'}`
                  : 'Ainda não lançada'}
              </p>
            </div>
            <span className="flex items-center gap-3">
              <span className={cn(!conta.lancada && 'text-texto-suave')}>
                {conta.lancada ? reais(conta.valor) : '—'}
              </span>
              {podeEditar && (
                <IconButton
                  rotulo={`${conta.lancada ? 'Editar' : 'Lançar'} ${NOMES_CONTA_FIXA[conta.tipo]}`}
                  onClick={() => setEditando(conta)}
                >
                  <Editar />
                </IconButton>
              )}
            </span>
          </li>
        ))}
      </ul>

      <Modal
        aberto={editando !== null}
        aoFechar={() => setEditando(null)}
        titulo={editando ? NOMES_CONTA_FIXA[editando.tipo] : ''}
      >
        {editando && (
          <FormContaFixa
            key={editando.tipo}
            periodo={periodo}
            conta={editando}
            aoConcluir={() => setEditando(null)}
          />
        )}
      </Modal>
    </Card>
  );
}

function AcaoMes({ periodo, fechado }: { periodo: AnoMes; fechado: boolean }) {
  const [confirmando, setConfirmando] = useState(false);
  const acao = useFecharOuReabrir(periodo);
  return (
    <>
      <Button
        variante={fechado ? 'secundario' : 'primario'}
        tamanho="sm"
        onClick={() => setConfirmando(true)}
      >
        {fechado ? 'Reabrir mês' : 'Fechar mês'}
      </Button>
      <Modal
        aberto={confirmando}
        aoFechar={() => setConfirmando(false)}
        titulo={fechado ? 'Reabrir o mês?' : 'Fechar o mês?'}
      >
        <div className="flex flex-col gap-4">
          <p className="text-[15px]">
            {fechado
              ? 'Os valores voltam a ser calculados na hora e o administrador pode alterar as contas e os gastos deste mês.'
              : 'Os valores de cada morador ficam travados. Gastos aprovados depois entram no mês seguinte. Você pode reabrir se precisar corrigir algo.'}
          </p>
          {acao.error && <p className="text-sm text-perigo">{acao.error.message}</p>}
          <div className="flex justify-end gap-3">
            <Button variante="secundario" onClick={() => setConfirmando(false)}>
              Voltar
            </Button>
            <Button
              disabled={acao.isPending}
              onClick={() =>
                acao.mutate(fechado ? 'reabrir' : 'fechar', {
                  onSuccess: () => setConfirmando(false),
                })
              }
            >
              {fechado ? 'Reabrir mês' : 'Fechar mês'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function Resumo({ data }: { data: FechamentoDoMes }) {
  const { caixinha, aReceberConvidados, notinhas } = data.resultado;
  const comConvidados = notinhas.filter((n) => n.convidados > 0);
  return (
    <div className="space-y-4">
      <CardPix pix={data.pix} />
      <Card>
        <CardHeader titulo="Caixinha do mês" lateral={reais(caixinha.saldoDoMes)} />
        <dl className="space-y-1 border-t border-borda pt-3 text-sm">
          <Linha rotulo="Contribuição dos moradores" valor={reais(caixinha.contribuicao)} />
          <Linha rotulo="Reembolsos de gastos" valor={reais(caixinha.reembolsos)} />
          <Linha rotulo="Gastos pagos pela caixinha" valor={`− ${reais(caixinha.gastos)}`} />
        </dl>
      </Card>
      <Card>
        <CardHeader titulo="A receber de convidados" lateral={reais(aReceberConvidados)} />
        {comConvidados.length === 0 ? (
          <p className="border-t border-borda pt-3 text-sm text-texto-suave">
            Nenhum convidado neste mês.
          </p>
        ) : (
          <ul className="divide-y divide-borda border-t border-borda text-sm">
            {comConvidados.map((n) => (
              <li key={n.id} className="flex justify-between gap-4 py-2">
                <span>
                  {n.descricao}
                  {n.observacaoConvidados && (
                    <span className="block text-texto-suave">{n.observacaoConvidados}</span>
                  )}
                </span>
                <span>{reais(n.convidados)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-texto-suave">{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  );
}

type GastosProps = {
  notinhas: ResultadoNotinha[];
  nomeDe: (id: string) => string;
  usuarioId?: string;
};

function GastosDoMes({ notinhas, nomeDe, usuarioId }: GastosProps) {
  return (
    <Card>
      <CardHeader
        titulo="Gastos do mês"
        lateral={`${notinhas.length} ${notinhas.length === 1 ? 'gasto' : 'gastos'}`}
      />
      {notinhas.length === 0 ? (
        <p className="border-t border-borda py-4 text-texto-suave">
          Nenhum gasto aprovado neste mês.
        </p>
      ) : (
        <ul className="divide-y divide-borda border-t border-borda">
          {notinhas.map((n) => {
            const minha = n.partes.find((p) => p.moradorId === usuarioId);
            return (
              <li
                key={n.id}
                className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium">{n.descricao}</p>
                  <p className="text-sm text-texto-suave">
                    {n.pagador.tipo === 'CAIXINHA'
                      ? 'Pago pela caixinha'
                      : `Pago por ${nomeDe(n.pagador.moradorId)}`}
                    {n.partes.length > 0 &&
                      ` · dividido entre ${n.partes.map((p) => nomeDe(p.moradorId)).join(', ')}`}
                    {n.convidados > 0 && ' e convidados'}
                  </p>
                </div>
                <div className="text-right">
                  <p>{reais(n.valor)}</p>
                  {minha && (
                    <p className="text-sm text-texto-suave">sua parte: {reais(minha.valor)}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
