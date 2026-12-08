import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { storage } from '../src/modules/documentos/storage.service';
import { criarUsuario, entrar, limparDocumentos, limparUsuarios } from './helpers';

const app = createApp();

let cookieAdmin: string;
let cookieAutor: string;
let cookieOutro: string;

beforeEach(async () => {
  const [admin, autor, outro] = await Promise.all([
    criarUsuario({ nome: 'Admin', perfil: 'ADMIN' }),
    criarUsuario({ nome: 'Rafael', perfil: 'MORADOR' }),
    criarUsuario({ nome: 'Bruno', perfil: 'MORADOR' }),
  ]);
  [cookieAdmin, cookieAutor, cookieOutro] = await Promise.all([
    entrar(app, admin.usuario),
    entrar(app, autor.usuario),
    entrar(app, outro.usuario),
  ]);
});

afterEach(async () => {
  await limparDocumentos();
  await limparUsuarios();
});

afterAll(() => prisma.$disconnect());

describe('permissões e autenticação de documentos', () => {
  it('exige login em todas as rotas, inclusive no download', async () => {
    const respostas = await Promise.all([
      request(app).get('/documentos'),
      request(app).get('/documentos/pastas'),
      request(app).get('/documentos/recentes'),
      request(app).get('/documentos/historico'),
      request(app).post('/documentos/pastas').send({ nome: 'Atas' }),
      request(app).post('/documentos/upload'),
      request(app).get('/documentos/id-qualquer/download'),
      request(app).patch('/documentos/id-qualquer/renomear').send({ nome: 'Novo' }),
      request(app).patch('/documentos/id-qualquer/mover').send({ pastaId: null }),
      request(app).delete('/documentos/id-qualquer'),
    ]);

    expect(respostas.every((r) => r.status === 401)).toBe(true);
  });
});

describe('hierarquia de pastas', () => {
  it('cria pastas aninhadas (Atas / 2026 / Dezembro), retorna trilha e impede excluir pasta não vazia', async () => {
    const pAtas = await request(app)
      .post('/documentos/pastas')
      .set('Cookie', cookieAutor)
      .send({ nome: 'Atas' });
    expect(pAtas.status).toBe(201);

    const duplicada = await request(app)
      .post('/documentos/pastas')
      .set('Cookie', cookieAutor)
      .send({ nome: 'atas' });
    expect(duplicada.status).toBe(409);

    const p2026 = await request(app)
      .post('/documentos/pastas')
      .set('Cookie', cookieAutor)
      .send({ nome: '2026', pastaPaiId: pAtas.body.pasta.id });
    expect(p2026.status).toBe(201);

    const pDez = await request(app)
      .post('/documentos/pastas')
      .set('Cookie', cookieAutor)
      .send({ nome: 'Dezembro', pastaPaiId: p2026.body.pasta.id });
    expect(pDez.status).toBe(201);

    const conteudoDez = await request(app)
      .get(`/documentos?pastaId=${pDez.body.pasta.id}`)
      .set('Cookie', cookieAutor);
    expect(conteudoDez.status).toBe(200);
    expect(conteudoDez.body.trilha.map((t: { nome: string }) => t.nome)).toEqual([
      'Atas',
      '2026',
      'Dezembro',
    ]);

    const todas = await request(app).get('/documentos/pastas').set('Cookie', cookieAutor);
    expect(todas.body.pastas.map((p: { caminho: string }) => p.caminho)).toEqual([
      'Atas',
      'Atas / 2026',
      'Atas / 2026 / Dezembro',
    ]);

    const excluirNaoVazia = await request(app)
      .delete(`/documentos/pastas/${pAtas.body.pasta.id}`)
      .set('Cookie', cookieAdmin);
    expect(excluirNaoVazia.status).toBe(409);

    const renomeada = await request(app)
      .patch(`/documentos/pastas/${pDez.body.pasta.id}`)
      .set('Cookie', cookieAutor)
      .send({ nome: 'Novembro' });
    expect(renomeada.status).toBe(200);
    expect(renomeada.body.pasta.nome).toBe('Novembro');

    const excluirFolha = await request(app)
      .delete(`/documentos/pastas/${pDez.body.pasta.id}`)
      .set('Cookie', cookieAutor);
    expect(excluirFolha.status).toBe(204);
  });
});

describe('upload, download protegido, renomear, mover, excluir e histórico', () => {
  it('rejeita upload sem arquivo ou com tipo não permitido', async () => {
    const semArquivo = await request(app).post('/documentos/upload').set('Cookie', cookieAutor);
    expect(semArquivo.status).toBe(400);

    const tipoInvalido = await request(app)
      .post('/documentos/upload')
      .set('Cookie', cookieAutor)
      .attach('arquivo', Buffer.from('#!/bin/sh'), {
        filename: 'script.sh',
        contentType: 'application/x-sh',
      });
    expect(tipoInvalido.status).toBe(400);
  });

  it('executa ciclo completo de upload, download, renomear, mover e excluir preservando histórico', async () => {
    const pastaAtas = await request(app)
      .post('/documentos/pastas')
      .set('Cookie', cookieAutor)
      .send({ nome: 'Atas' });
    const pastaId = pastaAtas.body.pasta.id as string;

    const conteudoPdf = Buffer.from('%PDF-1.4 Conteudo da ata da republica');
    const upload = await request(app)
      .post('/documentos/upload')
      .set('Cookie', cookieAutor)
      .field('nome', 'Ata Reunião')
      .attach('arquivo', conteudoPdf, {
        filename: 'ata-original.pdf',
        contentType: 'application/pdf',
      });

    expect(upload.status).toBe(201);
    const docId = upload.body.documento.id as string;
    expect(upload.body.documento).toMatchObject({
      nome: 'Ata Reunião',
      nomeOriginal: 'ata-original.pdf',
      mimeType: 'application/pdf',
      pastaId: null,
    });

    const recentes = await request(app).get('/documentos/recentes').set('Cookie', cookieOutro);
    expect(recentes.status).toBe(200);
    expect(recentes.body.documentos[0].id).toBe(docId);

    const download = await request(app)
      .get(`/documentos/${docId}/download`)
      .set('Cookie', cookieOutro)
      .buffer(true)
      .parse((res, cb) => {
        const partes: Buffer[] = [];
        res.on('data', (chunk: Buffer) => partes.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(partes)));
      });
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toContain('application/pdf');
    expect(download.headers['content-disposition']).toContain('attachment');
    expect(Buffer.compare(download.body as Buffer, conteudoPdf)).toBe(0);

    const bloqueadoOutro = await request(app)
      .patch(`/documentos/${docId}/renomear`)
      .set('Cookie', cookieOutro)
      .send({ nome: 'Tentativa' });
    expect(bloqueadoOutro.status).toBe(403);

    const renomeado = await request(app)
      .patch(`/documentos/${docId}/renomear`)
      .set('Cookie', cookieAutor)
      .send({ nome: 'Ata Geral 2026' });
    expect(renomeado.status).toBe(200);
    expect(renomeado.body.documento.nome).toBe('Ata Geral 2026');

    const movido = await request(app)
      .patch(`/documentos/${docId}/mover`)
      .set('Cookie', cookieAdmin)
      .send({ pastaId });
    expect(movido.status).toBe(200);
    expect(movido.body.documento.pastaId).toBe(pastaId);

    const noBanco = await prisma.documento.findUniqueOrThrow({ where: { id: docId } });
    expect(await storage.existe(noBanco.caminhoArquivo)).toBe(true);

    const excluido = await request(app).delete(`/documentos/${docId}`).set('Cookie', cookieAutor);
    expect(excluido.status).toBe(204);
    expect(await storage.existe(noBanco.caminhoArquivo)).toBe(false);

    const downloadAposExclusao = await request(app)
      .get(`/documentos/${docId}/download`)
      .set('Cookie', cookieAutor);
    expect(downloadAposExclusao.status).toBe(404);

    const historico = await request(app).get('/documentos/historico').set('Cookie', cookieAutor);
    expect(historico.status).toBe(200);
    expect(historico.body.historico.map((h: { acao: string }) => h.acao)).toEqual([
      'EXCLUIDO',
      'MOVIDO',
      'RENOMEADO',
      'ENVIADO',
    ]);
    expect(historico.body.historico[0].nomeDocumento).toBe('Ata Geral 2026');
    expect(historico.body.historico[1]).toMatchObject({
      acao: 'MOVIDO',
      valorAnterior: 'Raiz',
      valorNovo: 'Atas',
    });
    expect(historico.body.historico[2]).toMatchObject({
      acao: 'RENOMEADO',
      valorAnterior: 'Ata Reunião',
      valorNovo: 'Ata Geral 2026',
    });
  });
});
