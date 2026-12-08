# CasaColiseu

[![CI](https://github.com/EwertonG/CasaColiseu/actions/workflows/ci.yml/badge.svg)](https://github.com/EwertonG/CasaColiseu/actions/workflows/ci.yml)

Sistema de gestão da **República Coliseu**: contas da casa com divisão automática, escala da máquina de lavar, tarefas com rodízio, compras, documentos e moradores.

|                |                                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Cliente**    | Gustavo, morador da República Coliseu (João Monlevade)                                                                |
| **Equipe**     | Ewerton ([EwertonG](https://github.com/EwertonG)) e Matheus ([MatheusMarinho77](https://github.com/MatheusMarinho77)) |
| **Disciplina** | CSI410 — Engenharia de Software II — 2026/2 (UFOP/ICEA)                                                               |
| **Release**    | [v1.0](https://github.com/EwertonG/CasaColiseu/releases/tag/v1.0)                                                     |
| **Pipeline**   | [GitHub Actions](https://github.com/EwertonG/CasaColiseu/actions/workflows/ci.yml)                                    |

## Estrutura

```
apps/
  web/      # Front-end (React + Vite + TypeScript)
  api/      # Back-end (Node + Express + TypeScript)
packages/
  shared/   # Tipos e validações compartilhados
```

## Módulos

Cada módulo do sistema fica numa pasta na API e outra no site:

| Módulo           | API                               | Site                              |
| ---------------- | --------------------------------- | --------------------------------- |
| Login            | `apps/api/src/modules/auth`       | `apps/web/src/modules/auth`       |
| Início           | —                                 | `apps/web/src/modules/inicio`     |
| Moradores        | `apps/api/src/modules/moradores`  | `apps/web/src/modules/moradores`  |
| Contas           | `apps/api/src/modules/contas`     | `apps/web/src/modules/contas`     |
| Máquina de lavar | `apps/api/src/modules/maquina`    | `apps/web/src/modules/maquina`    |
| Tarefas          | `apps/api/src/modules/tarefas`    | `apps/web/src/modules/tarefas`    |
| Compras          | `apps/api/src/modules/compras`    | `apps/web/src/modules/compras`    |
| Documentos       | `apps/api/src/modules/documentos` | `apps/web/src/modules/documentos` |

Código comum aos dois lados (validações e tipos) fica em [`packages/shared`](packages/shared).

## Primeiros passos

Pré-requisitos: [Git](https://git-scm.com/), [Node.js 24](https://nodejs.org/) (npm 10+) e [Docker Desktop](https://www.docker.com/products/docker-desktop/) aberto.

```bash
git clone https://github.com/EwertonG/CasaColiseu.git
cd CasaColiseu
npm run iniciar
```

O `npm run iniciar` faz tudo de uma vez:

1. Cria o `apps/api/.env` a partir do `.env.example`, se ainda não existir.
2. Instala as dependências, se ainda não estiverem instaladas.
3. Sobe o banco no Docker e aplica as migrations.
4. Cria o administrador, se `ADMIN_NOME`, `ADMIN_USUARIO` e `ADMIN_SENHA` estiverem preenchidos no `apps/api/.env` (se ele já existir, nada muda).
5. Sobe o site e a API.

Nas próximas vezes, o mesmo comando serve para rodar o projeto.

- Site: http://localhost:5173
- API: http://localhost:3333/health (deve responder `"db": "ok"`)

O `.env.example` já funciona para desenvolvimento. Para um ambiente real, gere um `JWT_SECRET` próprio (o comando está no arquivo).

## Scripts

| Script                                 | O que faz                                                                |
| -------------------------------------- | ------------------------------------------------------------------------ |
| `npm run iniciar`                      | Prepara tudo (configuração, dependências, banco, admin) e roda o projeto |
| `npm run dev`                          | Sobe o site e a API juntos, recarregando ao salvar                       |
| `npm run build`                        | Gera o build de produção de todos os pacotes                             |
| `npm test`                             | Roda os testes automáticos                                               |
| `npm run test:cov -w @casacoliseu/api` | Roda os testes e gera o relatório de cobertura                           |
| `npm run lint`                         | Verifica o código com ESLint                                             |
| `npm run typecheck`                    | Verifica os tipos do TypeScript                                          |
| `npm run format`                       | Formata o código com Prettier                                            |
| `npm run db:up`                        | Sobe o Postgres no Docker                                                |
| `npm run db:down`                      | Derruba o Postgres (os dados ficam guardados no volume)                  |
| `npm run db:migrate`                   | Cria uma migration nova durante o desenvolvimento                        |
| `npm run db:deploy`                    | Aplica as migrations do banco, sem apagar dados                          |
| `npm run db:seed`                      | Cria o administrador inicial a partir do `apps/api/.env`                 |
| `npm run db:studio`                    | Abre o Prisma Studio para ver os dados                                   |

## Banco de dados

O Postgres roda em Docker, na porta **5433** (para não conflitar com outro Postgres local). O seed cria só o administrador; os demais moradores são cadastrados por ele pelo sistema.

## Testes

```bash
npm run db:up
npm test
```

Os testes da API usam um banco separado (`casacoliseu_test`), criado automaticamente na primeira execução. Cada teste apaga os dados que criou; o banco principal nunca é usado.

## Integração contínua

A cada pull request e push na `main`, o [GitHub Actions](.github/workflows/ci.yml) verifica lint, formatação, tipos, build e testes (com um Postgres temporário), e gera dois artefatos na página da execução:

- `casacoliseu-build-<commit>`: build de produção do site (`apps/web/dist`) e da API (`apps/api/dist`), com as migrations e os arquivos para instalar e rodar.
- `cobertura`: relatório de cobertura dos testes da API.

Um PR só entra na `main` com a aprovação de outro integrante.

## Como testar o sistema

Depois do `npm run iniciar`, abra http://localhost:5173 e entre com o administrador definido em `ADMIN_USUARIO` e `ADMIN_SENHA` no `apps/api/.env`. Em **Moradores**, cadastre um ou dois moradores de teste para ver o sistema pelo lado de quem não é administrador.

Roteiro sugerido:

1. **Moradores** (admin): cadastre moradores, edite e desative um. Morador inativo não entra no sistema, não entra na divisão das contas nem na escala.
2. **Contas** (admin): registre as contas fixas do mês (aluguel, luz, água, internet, caixinha) e veja a divisão por morador, em centavos, fechando o total exato. Exclua um morador de uma conta e veja a divisão mudar.
3. **Notinhas**: como morador, envie um gasto que você pagou, com os participantes. Como admin, aprove ou recuse. Só o aprovado entra no fechamento e no saldo de cada um.
4. **Fechamento do mês**: confira o saldo de cada morador (a pagar ou a receber) e feche o mês. Depois de fechado, os valores ficam travados.
5. **Máquina de lavar**: o admin define a escala padrão da semana e altera dias específicos. Como morador, peça para trocar seu dia com outro morador. A escala só muda quando o outro aceita.
6. **Tarefas**: o admin cria tarefas e configura o **rodízio** (tarefas fixas e ordem dos moradores), que gera as tarefas de cada semana, marcadas com 🔁. Como morador, conclua e desfaça uma tarefa sua e peça a **troca** de uma tarefa com outro morador.
7. **Compras**: marque itens da casa como em falta e veja a lista "Para a próxima ida ao mercado".
8. **Documentos**: crie pastas, envie um arquivo, renomeie, mova, baixe e exclua. Veja o histórico de alterações.
9. **Início**: confira o resumo do dia (pendências, quem lava hoje, saldo do mês).

### Mudança implementada

Pedidos do cliente depois do incremento 1 ([PR #13](https://github.com/EwertonG/CasaColiseu/pull/13)):

- **M04 — Rodízio automático de tarefas**: a cada semana, todos andam uma posição na lista de tarefas fixas.
- **M05 — Troca de tarefa entre moradores**: um pede, o outro aceita ou recusa; ao aceitar, as tarefas trocam de responsável.
- **M06 — Desfazer tarefa concluída**: o morador desfaz a própria tarefa até o fim da semana do prazo; depois, só o admin.

## Limitações conhecidas

- Não há troca nem recuperação de senha: a senha é definida pelo administrador no cadastro do morador.
- Os documentos ficam no disco do servidor (`apps/api/uploads`), sem cópia em nuvem.
- Não há notificações: os pedidos de troca e as notinhas aparecem quando o morador abre o sistema.
- A troca de dia da máquina vale só para aquela semana; a escala padrão continua a mesma.

**Ficaram para evolução:** página pública para calouros, barra de navegação inferior no celular, troca e recuperação de senha, chat interno e implantação em um servidor.
