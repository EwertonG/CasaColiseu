import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { criarUsuario, entrar, limparCompras, limparUsuarios } from './helpers';

const app = createApp();

let cookieAdmin: string;
let cookieMorador: string;

beforeEach(async () => {
  const [admin, morador] = await Promise.all([
    criarUsuario({ nome: 'Admin', perfil: 'ADMIN' }),
    criarUsuario({ nome: 'Morador', perfil: 'MORADOR' }),
  ]);
  [cookieAdmin, cookieMorador] = await Promise.all([
    entrar(app, admin.usuario),
    entrar(app, morador.usuario),
  ]);
});

afterEach(async () => {
  await limparCompras();
  await limparUsuarios();
});

afterAll(() => prisma.$disconnect());

describe('permissões de compras', () => {
  it('exige login em todas as rotas', async () => {
    const respostas = await Promise.all([
      request(app).get('/compras'),
      request(app).post('/compras').send({ nome: 'Café' }),
      request(app).put('/compras/id-qualquer').send({ nome: 'Café' }),
      request(app).delete('/compras/id-qualquer'),
      request(app).patch('/compras/id-qualquer/status'),
    ]);

    expect(respostas.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
  });

  it('barra morador comum no CRUD (POST, PUT, DELETE)', async () => {
    const criado = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Detergente' });
    const id = criado.body.item.id as string;

    const [resPost, resPut, resDelete] = await Promise.all([
      request(app).post('/compras').set('Cookie', cookieMorador).send({ nome: 'Sabão' }),
      request(app).put(`/compras/${id}`).set('Cookie', cookieMorador).send({ nome: 'Outro' }),
      request(app).delete(`/compras/${id}`).set('Cookie', cookieMorador),
    ]);

    expect([resPost.status, resPut.status, resDelete.status]).toEqual([403, 403, 403]);
  });
});

describe('CRUD de itens da casa (admin) e status (todos)', () => {
  it('permite ao admin criar, listar ordenado, editar e excluir itens', async () => {
    const c1 = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Papel higiênico' });
    expect(c1.status).toBe(201);
    expect(c1.body.item).toMatchObject({ nome: 'Papel higiênico', emFalta: false });

    const c2 = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Café' });
    expect(c2.status).toBe(201);

    const edicao = await request(app)
      .put(`/compras/${c2.body.item.id}`)
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Café em pó' });
    expect(edicao.status).toBe(200);
    expect(edicao.body.item.nome).toBe('Café em pó');

    const lista = await request(app).get('/compras').set('Cookie', cookieMorador);
    expect(lista.status).toBe(200);
    expect(lista.body.itens.map((i: { nome: string }) => i.nome)).toEqual([
      'Café em pó',
      'Papel higiênico',
    ]);

    const exclusao = await request(app)
      .delete(`/compras/${c1.body.item.id}`)
      .set('Cookie', cookieAdmin);
    expect(exclusao.status).toBe(204);

    const listaFinal = await request(app).get('/compras').set('Cookie', cookieMorador);
    expect(listaFinal.body.itens).toHaveLength(1);
  });

  it('permite a qualquer morador alternar o status entre Em estoque e Em falta', async () => {
    const { body } = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Óleo de cozinha' });
    const id = body.item.id as string;

    const paraEmFalta = await request(app)
      .patch(`/compras/${id}/status`)
      .set('Cookie', cookieMorador);
    expect(paraEmFalta.status).toBe(200);
    expect(paraEmFalta.body.item.emFalta).toBe(true);

    const paraEmEstoque = await request(app)
      .patch(`/compras/${id}/status`)
      .set('Cookie', cookieMorador)
      .send({ emFalta: false });
    expect(paraEmEstoque.status).toBe(200);
    expect(paraEmEstoque.body.item.emFalta).toBe(false);
  });

  it('valida nome inválido, duplicidade e item inexistente', async () => {
    await request(app).post('/compras').set('Cookie', cookieAdmin).send({ nome: 'Açúcar' });

    const duplicado = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'açúcar' });
    expect(duplicado.status).toBe(409);

    const invalido = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'A' });
    expect(invalido.status).toBe(400);

    const naoExiste = await request(app)
      .patch('/compras/item-inexistente/status')
      .set('Cookie', cookieMorador);
    expect(naoExiste.status).toBe(404);
  });
});
