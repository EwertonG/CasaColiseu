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
      request(app).patch('/compras/id-qualquer/quantidade').send({ quantidade: 1 }),
    ]);

    expect(respostas.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
  });

  it('permite ao morador cadastrar, mas barra edição e exclusão', async () => {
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

    expect([resPost.status, resPut.status, resDelete.status]).toEqual([201, 403, 403]);
  });
});

describe('CRUD de itens da casa (admin) e status (todos)', () => {
  it('permite ao admin criar, listar ordenado, editar e excluir itens', async () => {
    const c1 = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Papel higiênico' });
    expect(c1.status).toBe(201);
    expect(c1.body.item).toMatchObject({
      nome: 'Papel higiênico',
      quantidade: 0,
      unidade: 'unidade',
      minimo: 1,
      emFalta: true,
      acabando: false,
    });

    const c2 = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Café', quantidade: 3, unidade: 'pacotes', minimo: 2 });
    expect(c2.status).toBe(201);
    expect(c2.body.item).toMatchObject({ quantidade: 3, unidade: 'pacotes', emFalta: false });

    const edicao = await request(app)
      .put(`/compras/${c2.body.item.id}`)
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Café em pó', quantidade: 3, unidade: 'pacotes', minimo: 2 });
    expect(edicao.status).toBe(200);
    expect(edicao.body.item.nome).toBe('Café em pó');

    const lista = await request(app).get('/compras').set('Cookie', cookieMorador);
    expect(lista.status).toBe(200);
    expect(lista.body.itens.map((i: { nome: string }) => i.nome)).toEqual([
      'Papel higiênico',
      'Café em pó',
    ]);

    const exclusao = await request(app)
      .delete(`/compras/${c1.body.item.id}`)
      .set('Cookie', cookieAdmin);
    expect(exclusao.status).toBe(204);

    const listaFinal = await request(app).get('/compras').set('Cookie', cookieMorador);
    expect(listaFinal.body.itens).toHaveLength(1);
  });

  it('permite a qualquer morador ajustar a quantidade e marca acabando e em falta', async () => {
    const { body } = await request(app)
      .post('/compras')
      .set('Cookie', cookieAdmin)
      .send({ nome: 'Óleo de cozinha', quantidade: 3, unidade: 'garrafas', minimo: 2 });
    const id = body.item.id as string;
    const ajustar = (quantidade: unknown) =>
      request(app)
        .patch(`/compras/${id}/quantidade`)
        .set('Cookie', cookieMorador)
        .send({ quantidade });

    const acabando = await ajustar(1);
    expect(acabando.status).toBe(200);
    expect(acabando.body.item).toMatchObject({ quantidade: 1, acabando: true, emFalta: false });

    const zerado = await ajustar(0);
    expect(zerado.body.item).toMatchObject({ quantidade: 0, acabando: false, emFalta: true });

    const reposto = await ajustar(5);
    expect(reposto.body.item).toMatchObject({ quantidade: 5, acabando: false, emFalta: false });

    const invalidos = await Promise.all([
      ajustar(-1),
      ajustar(1.5),
      ajustar('dois'),
      ajustar(undefined),
    ]);
    expect(invalidos.map((r) => r.status)).toEqual([400, 400, 400, 400]);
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
      .patch('/compras/item-inexistente/quantidade')
      .set('Cookie', cookieMorador)
      .send({ quantidade: 1 });
    expect(naoExiste.status).toBe(404);
  });
});
