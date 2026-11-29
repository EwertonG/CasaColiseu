import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FolderOpen, PencilLine } from 'lucide-react';
import { Card, CardHeader, IconButton, Modal } from '../../components/ui';
import { iconesAcao } from '../../lib/icones';
import { mesAtual, mesPorExtenso } from '../../lib/meses';
import { useSessao } from '../auth/useSessao';
import { CardSaldo } from './CardSaldo';
import { FormGasto } from './FormGasto';
import { GastosAguardando, MeusGastos } from './ListaGastos';

export function ContasPage() {
  const navigate = useNavigate();
  const { ehAdmin } = useSessao();
  const atual = mesAtual();
  const [novoGasto, setNovoGasto] = useState(false);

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
            <Opcao
              icone={<PencilLine className="size-4" aria-hidden />}
              titulo={ehAdmin ? 'Lançar gasto' : 'Enviar gasto'}
              descricao={
                ehAdmin
                  ? 'Lance uma compra feita por um morador ou pela caixinha. Entra direto na conta.'
                  : 'Lance uma compra que você fez e quer dividir com alguém da casa. Entra na conta depois que o administrador aprovar.'
              }
              aoAbrir={() => setNovoGasto(true)}
            />
          </ul>
        </Card>

        <CardSaldo mes={atual} />
      </div>

      {ehAdmin ? <GastosAguardando /> : <MeusGastos />}

      <Modal
        aberto={novoGasto}
        aoFechar={() => setNovoGasto(false)}
        titulo={ehAdmin ? 'Lançar gasto' : 'Enviar gasto'}
      >
        {novoGasto && <FormGasto aoConcluir={() => setNovoGasto(false)} />}
      </Modal>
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
