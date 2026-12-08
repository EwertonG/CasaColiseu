import { useState, type FormEvent } from 'react';
import {
  ChevronRight,
  Download,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  Pencil,
  Trash2,
  Upload,
} from 'lucide-react';
import type { DocumentoItem, ItemTrilhaPasta, PastaItem, PastaOpcao } from '@casacoliseu/shared';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  IconButton,
  Input,
  Modal,
  Select,
} from '../../components/ui';
import { cn } from '../../lib/cn';
import { useSessao } from '../auth/useSessao';
import {
  baixarDocumento,
  useConteudoPasta,
  useCriarPasta,
  useDocumentosRecentes,
  useExcluirDocumento,
  useExcluirPasta,
  useMoverDocumento,
  useRenomearDocumento,
  useRenomearPasta,
  useTodasPastas,
} from './api';
import { ModalEnviarDocumento } from './ModalEnviarDocumento';
import { CardHistorico } from './CardHistorico';

type ModalDocumento =
  | { tipo: 'upload' }
  | { tipo: 'novaPasta' }
  | { tipo: 'renomearDoc'; doc: DocumentoItem }
  | { tipo: 'moverDoc'; doc: DocumentoItem }
  | { tipo: 'excluirDoc'; doc: DocumentoItem }
  | { tipo: 'renomearPasta'; pasta: PastaItem }
  | { tipo: 'excluirPasta'; pasta: PastaItem }
  | null;

const formatoDataCurta = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function plural(n: number, singular: string, pluralTexto: string) {
  return `${n} ${n === 1 ? singular : pluralTexto}`;
}

export function DocumentosPage() {
  const { usuario, ehAdmin } = useSessao();
  const [pastaAtualId, setPastaAtualId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalDocumento>(null);
  const [erroDownload, setErroDownload] = useState<string | null>(null);
  const [baixandoId, setBaixandoId] = useState<string | null>(null);

  const conteudoQuery = useConteudoPasta(pastaAtualId);
  const recentesQuery = useDocumentosRecentes();
  const todasPastasQuery = useTodasPastas();

  const pastas = conteudoQuery.data?.pastas ?? [];
  const documentos = conteudoQuery.data?.documentos ?? [];
  const trilha = conteudoQuery.data?.trilha ?? [];
  const recentes = recentesQuery.data ?? [];
  const todasPastas = todasPastasQuery.data ?? [];

  const fazerDownload = async (doc: DocumentoItem) => {
    setErroDownload(null);
    setBaixandoId(doc.id);
    try {
      await baixarDocumento(doc);
    } catch (erro) {
      setErroDownload(erro instanceof Error ? erro.message : 'Erro ao baixar documento.');
    } finally {
      setBaixandoId(null);
    }
  };

  const podeGerenciarDoc = (doc: DocumentoItem) => ehAdmin || doc.enviadoPor.id === usuario?.id;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-sans text-3xl font-semibold">Documentos</h1>
          <p className="mt-1 text-texto-suave">
            Contratos, atas, comprovantes e arquivos importantes da república.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variante="secundario" onClick={() => setModal({ tipo: 'novaPasta' })}>
            <FolderPlus className="size-4" />
            Nova pasta
          </Button>
          <Button onClick={() => setModal({ tipo: 'upload' })}>
            <Upload className="size-4" />
            Enviar documento
          </Button>
        </div>
      </header>

      {erroDownload && (
        <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
          {erroDownload}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader
            titulo={conteudoQuery.data?.pastaAtual?.nome ?? 'Arquivos e pastas'}
            lateral={
              conteudoQuery.data
                ? `${plural(pastas.length, 'pasta', 'pastas')} · ${plural(documentos.length, 'arquivo', 'arquivos')}`
                : undefined
            }
          />

          <TrilhaNavegacao
            trilha={trilha}
            pastaAtualId={pastaAtualId}
            aoNavegar={setPastaAtualId}
          />

          {conteudoQuery.isPending && (
            <p className="py-6 text-texto-suave">Carregando documentos...</p>
          )}

          {conteudoQuery.error && (
            <div className="flex items-center gap-3 py-6 text-perigo">
              <p>{conteudoQuery.error.message}</p>
              <Button
                variante="secundario"
                tamanho="sm"
                onClick={() => void conteudoQuery.refetch()}
              >
                Tentar de novo
              </Button>
            </div>
          )}

          {conteudoQuery.data && pastas.length === 0 && documentos.length === 0 && (
            <p className="border-t border-borda py-6 text-texto-suave">Esta pasta está vazia.</p>
          )}

          {conteudoQuery.data && pastas.length > 0 && (
            <div className="mb-4 grid grid-cols-1 gap-3 border-t border-borda pt-4 sm:grid-cols-2">
              {pastas.map((pasta) => (
                <div
                  key={pasta.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-borda bg-creme/40 p-3 transition hover:border-borda-forte"
                >
                  <button
                    type="button"
                    onClick={() => setPastaAtualId(pasta.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Folder className="size-5 shrink-0 text-amarelo-escuro" />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium">{pasta.nome}</p>
                      <p className="text-xs text-texto-suave">
                        {plural(pasta.totalSubpastas, 'subpasta', 'subpastas')} ·{' '}
                        {plural(pasta.totalDocumentos, 'arquivo', 'arquivos')}
                      </p>
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <IconButton
                      rotulo={`Renomear pasta "${pasta.nome}"`}
                      onClick={() => setModal({ tipo: 'renomearPasta', pasta })}
                    >
                      <Pencil />
                    </IconButton>
                    <IconButton
                      rotulo={`Excluir pasta "${pasta.nome}"`}
                      variante="perigo"
                      onClick={() => setModal({ tipo: 'excluirPasta', pasta })}
                    >
                      <Trash2 />
                    </IconButton>
                  </div>
                </div>
              ))}
            </div>
          )}

          {conteudoQuery.data && documentos.length > 0 && (
            <ul className="divide-y divide-borda border-t border-borda">
              {documentos.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="size-5 shrink-0 text-texto-suave" />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium">{doc.nome}</p>
                      <p className="text-xs text-texto-suave">
                        {formatarTamanho(doc.tamanho)} · enviado por {doc.enviadoPor.nome} em{' '}
                        {formatoDataCurta.format(new Date(doc.createdAt))}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <IconButton
                      rotulo={`Baixar "${doc.nome}"`}
                      disabled={baixandoId === doc.id}
                      onClick={() => void fazerDownload(doc)}
                    >
                      <Download />
                    </IconButton>
                    {podeGerenciarDoc(doc) && (
                      <>
                        <IconButton
                          rotulo={`Renomear "${doc.nome}"`}
                          onClick={() => setModal({ tipo: 'renomearDoc', doc })}
                        >
                          <Pencil />
                        </IconButton>
                        <IconButton
                          rotulo={`Mover "${doc.nome}"`}
                          onClick={() => setModal({ tipo: 'moverDoc', doc })}
                        >
                          <FolderInput />
                        </IconButton>
                        <IconButton
                          rotulo={`Excluir "${doc.nome}"`}
                          variante="perigo"
                          onClick={() => setModal({ tipo: 'excluirDoc', doc })}
                        >
                          <Trash2 />
                        </IconButton>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader titulo="Enviados recentemente" />

          {recentesQuery.isPending ? (
            <p className="py-4 text-sm text-texto-suave">Carregando...</p>
          ) : recentes.length === 0 ? (
            <p className="border-t border-borda py-4 text-sm text-texto-suave">
              Nenhum documento enviado ainda.
            </p>
          ) : (
            <ul className="divide-y divide-borda border-t border-borda">
              {recentes.map((doc) => (
                <li key={doc.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{doc.nome}</p>
                    <p className="text-xs text-texto-suave">
                      {doc.enviadoPor.nome} · {formatarTamanho(doc.tamanho)}
                    </p>
                    <Badge className="mt-1 px-2 py-0 text-xs">{doc.pastaNome ?? 'Raiz'}</Badge>
                  </div>
                  <IconButton
                    rotulo={`Baixar "${doc.nome}"`}
                    disabled={baixandoId === doc.id}
                    onClick={() => void fazerDownload(doc)}
                  >
                    <Download />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <CardHistorico />

      <ModalAcaoDocumento
        modal={modal}
        pastas={todasPastas}
        pastaAtualId={pastaAtualId}
        caminhoAtual={
          trilha.length > 0 ? trilha.map((t) => t.nome).join(' / ') : 'Documentos (raiz)'
        }
        aoFechar={() => setModal(null)}
      />
    </div>
  );
}

type TrilhaProps = {
  trilha: ItemTrilhaPasta[];
  pastaAtualId: string | null;
  aoNavegar: (pastaId: string | null) => void;
};

function TrilhaNavegacao({ trilha, pastaAtualId, aoNavegar }: TrilhaProps) {
  return (
    <nav
      aria-label="Localização atual"
      className="mb-3 flex flex-wrap items-center gap-1 rounded-lg bg-creme/60 px-3 py-2 text-sm"
    >
      <button
        type="button"
        aria-current={pastaAtualId === null ? 'page' : undefined}
        onClick={() => aoNavegar(null)}
        className={cn(
          'rounded px-1.5 py-0.5 transition hover:bg-creme-escuro',
          pastaAtualId === null ? 'font-semibold text-tinta' : 'text-texto-suave hover:text-tinta',
        )}
      >
        Documentos
      </button>

      {trilha.map((item, idx) => {
        const ehUltimo = idx === trilha.length - 1;
        return (
          <span key={item.id} className="inline-flex items-center gap-1">
            <ChevronRight className="size-4 text-texto-suave" aria-hidden />
            <button
              type="button"
              aria-current={ehUltimo ? 'page' : undefined}
              onClick={() => aoNavegar(item.id)}
              className={cn(
                'rounded px-1.5 py-0.5 transition hover:bg-creme-escuro',
                ehUltimo ? 'font-semibold text-tinta' : 'text-texto-suave hover:text-tinta',
              )}
            >
              {item.nome}
            </button>
          </span>
        );
      })}
    </nav>
  );
}

type ModalAcaoProps = {
  modal: ModalDocumento;
  pastas: PastaOpcao[];
  pastaAtualId: string | null;
  caminhoAtual: string;
  aoFechar: () => void;
};

function ModalAcaoDocumento({
  modal,
  pastas,
  pastaAtualId,
  caminhoAtual,
  aoFechar,
}: ModalAcaoProps) {
  if (!modal) return null;

  if (modal.tipo === 'upload') {
    return (
      <ModalEnviarDocumento
        key={pastaAtualId ?? 'raiz'}
        pastaAtualId={pastaAtualId}
        pastas={pastas}
        aoFechar={aoFechar}
      />
    );
  }
  if (modal.tipo === 'novaPasta') {
    return (
      <ModalNovaPasta
        key={pastaAtualId ?? 'raiz'}
        pastaPaiId={pastaAtualId}
        caminhoAtual={caminhoAtual}
        aoFechar={aoFechar}
      />
    );
  }
  if (modal.tipo === 'renomearDoc') {
    return <ModalRenomearDoc key={modal.doc.id} doc={modal.doc} aoFechar={aoFechar} />;
  }
  if (modal.tipo === 'moverDoc') {
    return <ModalMoverDoc key={modal.doc.id} doc={modal.doc} pastas={pastas} aoFechar={aoFechar} />;
  }
  if (modal.tipo === 'excluirDoc') {
    return <ModalExcluirDoc key={modal.doc.id} doc={modal.doc} aoFechar={aoFechar} />;
  }
  if (modal.tipo === 'renomearPasta') {
    return <ModalRenomearPasta key={modal.pasta.id} pasta={modal.pasta} aoFechar={aoFechar} />;
  }
  return <ModalExcluirPasta key={modal.pasta.id} pasta={modal.pasta} aoFechar={aoFechar} />;
}

function ModalNovaPasta({
  pastaPaiId,
  caminhoAtual,
  aoFechar,
}: {
  pastaPaiId: string | null;
  caminhoAtual: string;
  aoFechar: () => void;
}) {
  const [nome, setNome] = useState('');
  const criar = useCriarPasta();

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    criar.mutate({ nome, pastaPaiId }, { onSuccess: aoFechar });
  };

  return (
    <Modal aberto aoFechar={aoFechar} titulo="Nova pasta" descricao={`Local: ${caminhoAtual}`}>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <Input
          id="nova-pasta-nome"
          label="Nome da pasta"
          placeholder="ex.: Atas, 2026, Dezembro"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        {criar.error && (
          <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
            {criar.error.message}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-3">
          <Button variante="secundario" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!nome.trim() || criar.isPending}>
            {criar.isPending ? 'Criando...' : 'Criar pasta'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ModalRenomearDoc({ doc, aoFechar }: { doc: DocumentoItem; aoFechar: () => void }) {
  const [nome, setNome] = useState(doc.nome);
  const renomear = useRenomearDocumento();

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    renomear.mutate({ id: doc.id, dados: { nome } }, { onSuccess: aoFechar });
  };

  return (
    <Modal aberto aoFechar={aoFechar} titulo={`Renomear "${doc.nome}"`}>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <Input
          id="renomear-doc-nome"
          label="Novo nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        {renomear.error && (
          <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
            {renomear.error.message}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-3">
          <Button variante="secundario" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!nome.trim() || renomear.isPending}>
            {renomear.isPending ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ModalMoverDoc({
  doc,
  pastas,
  aoFechar,
}: {
  doc: DocumentoItem;
  pastas: PastaOpcao[];
  aoFechar: () => void;
}) {
  const [pastaId, setPastaId] = useState(doc.pastaId ?? '');
  const mover = useMoverDocumento();

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    mover.mutate({ id: doc.id, dados: { pastaId: pastaId || null } }, { onSuccess: aoFechar });
  };

  return (
    <Modal aberto aoFechar={aoFechar} titulo={`Mover "${doc.nome}"`}>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <Select
          id="mover-doc-pasta"
          label="Pasta de destino"
          value={pastaId}
          onChange={(e) => setPastaId(e.target.value)}
        >
          <option value="">Documentos (raiz)</option>
          {pastas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.caminho}
            </option>
          ))}
        </Select>
        {mover.error && (
          <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
            {mover.error.message}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-3">
          <Button variante="secundario" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={mover.isPending}>
            {mover.isPending ? 'Movendo...' : 'Mover'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ModalExcluirDoc({ doc, aoFechar }: { doc: DocumentoItem; aoFechar: () => void }) {
  const excluir = useExcluirDocumento();

  return (
    <Modal aberto aoFechar={aoFechar} titulo={`Excluir "${doc.nome}"?`}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px]">
          O arquivo <strong>{doc.nome}</strong> será removido permanentemente. O registro da
          exclusão continuará visível no histórico.
        </p>
        {excluir.error && (
          <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
            {excluir.error.message}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-3">
          <Button variante="secundario" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button
            variante="perigo"
            disabled={excluir.isPending}
            onClick={() => excluir.mutate(doc.id, { onSuccess: aoFechar })}
          >
            {excluir.isPending ? 'Excluindo...' : 'Excluir'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ModalRenomearPasta({ pasta, aoFechar }: { pasta: PastaItem; aoFechar: () => void }) {
  const [nome, setNome] = useState(pasta.nome);
  const renomear = useRenomearPasta();

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    renomear.mutate({ id: pasta.id, dados: { nome } }, { onSuccess: aoFechar });
  };

  return (
    <Modal aberto aoFechar={aoFechar} titulo={`Renomear pasta "${pasta.nome}"`}>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <Input
          id="renomear-pasta-nome"
          label="Nome da pasta"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        {renomear.error && (
          <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
            {renomear.error.message}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-3">
          <Button variante="secundario" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!nome.trim() || renomear.isPending}>
            {renomear.isPending ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ModalExcluirPasta({ pasta, aoFechar }: { pasta: PastaItem; aoFechar: () => void }) {
  const excluir = useExcluirPasta();

  return (
    <Modal aberto aoFechar={aoFechar} titulo={`Excluir pasta "${pasta.nome}"?`}>
      <div className="flex flex-col gap-4">
        <p className="text-[15px]">
          Só é possível excluir pastas vazias. Deseja excluir <strong>{pasta.nome}</strong>?
        </p>
        {excluir.error && (
          <p role="alert" className="rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
            {excluir.error.message}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-3">
          <Button variante="secundario" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button
            variante="perigo"
            disabled={excluir.isPending}
            onClick={() => excluir.mutate(pasta.id, { onSuccess: aoFechar })}
          >
            {excluir.isPending ? 'Excluindo...' : 'Excluir pasta'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
