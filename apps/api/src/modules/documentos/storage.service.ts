import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { access, mkdir, rm, unlink, writeFile } from 'node:fs/promises';
import { basename, extname, isAbsolute, join, resolve } from 'node:path';
import { env } from '../../env';

export type SalvarArquivoInput = {
  buffer: Buffer;
  nomeOriginal: string;
  mimeType: string;
};

export interface StorageProvider {
  salvar(entrada: SalvarArquivoInput): Promise<string>;
  existe(chave: string): Promise<boolean>;
  abrirStream(chave: string): ReadStream;
  remover(chave: string): Promise<void>;
}

const raizApi = resolve(import.meta.dirname, '../../..');

export function resolverDiretorioUploads(): string {
  return isAbsolute(env.UPLOAD_DIR) ? env.UPLOAD_DIR : resolve(raizApi, env.UPLOAD_DIR);
}

function caminhoSeguro(chave: string): string {
  const nomeLimpo = basename(chave);
  return join(resolverDiretorioUploads(), nomeLimpo);
}

class LocalStorageProvider implements StorageProvider {
  async salvar({ buffer, nomeOriginal }: SalvarArquivoInput): Promise<string> {
    const dir = resolverDiretorioUploads();
    await mkdir(dir, { recursive: true });

    const ext = extname(nomeOriginal)
      .toLowerCase()
      .replace(/[^.a-z0-9]/g, '')
      .slice(0, 10);
    const chave = `${randomUUID()}${ext}`;
    await writeFile(join(dir, chave), buffer);
    return chave;
  }

  async existe(chave: string): Promise<boolean> {
    try {
      await access(caminhoSeguro(chave));
      return true;
    } catch {
      return false;
    }
  }

  abrirStream(chave: string): ReadStream {
    return createReadStream(caminhoSeguro(chave));
  }

  async remover(chave: string): Promise<void> {
    await unlink(caminhoSeguro(chave)).catch(() => undefined);
  }
}

export const storage: StorageProvider = new LocalStorageProvider();

export async function limparDiretorioUploads(): Promise<void> {
  await rm(resolverDiretorioUploads(), { recursive: true, force: true });
}
