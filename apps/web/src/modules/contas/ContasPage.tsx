import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FolderOpen } from 'lucide-react';
import { Card, CardHeader, IconButton } from '../../components/ui';
import { iconesAcao } from '../../lib/icones';
import { mesAtual, mesPorExtenso } from '../../lib/meses';
import { CardSaldo } from './CardSaldo';

export function ContasPage() {
  const navigate = useNavigate();
  const atual = mesAtual();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium">Contas</p>
        <h1 className="mt-3 font-sans text-3xl font-semibold">Contas da casa</h1>
        <p className="mt-1 text-texto-suave">
          {mesPorExtenso(atual)} em andamento. Escolha o que você quer fazer.
        </p>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader titulo="O que você quer fazer?" />
          <ul className="divide-y divide-borda border-t border-borda">
            <Opcao
              icone={<FolderOpen className="size-4" aria-hidden />}
              titulo="Visualizar conta"
              descricao="Fechamento de qualquer mês: aluguel, luz, água, caixinha, internet, gastos e quanto cada um paga."
              aoAbrir={() => navigate(`/contas/${atual.ano}/${atual.mes}`)}
            />
          </ul>
        </Card>

        <CardSaldo mes={atual} />
      </div>
    </div>
  );
}

type OpcaoProps = {
  icone: ReactNode;
  titulo: string;
  descricao: string;
  aoAbrir: () => void;
};

function Opcao({ icone, titulo, descricao, aoAbrir }: OpcaoProps) {
  const { abrir: Abrir } = iconesAcao;
  return (
    <li className="flex items-center gap-4 py-4">
      <span className="text-texto-suave">{icone}</span>
      <div className="flex-1">
        <p className="text-[15px] font-medium">{titulo}</p>
        <p className="text-sm text-texto-suave">{descricao}</p>
      </div>
      <IconButton rotulo={titulo} onClick={aoAbrir}>
        <Abrir />
      </IconButton>
    </li>
  );
}
