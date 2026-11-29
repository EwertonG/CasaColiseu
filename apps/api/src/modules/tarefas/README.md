# Tarefas (API)

- `GET /tarefas?semana=YYYY-MM-DD`: tarefas da semana (segunda a domingo) de moradores ativos
- `PATCH /tarefas/:id/status`: morador conclui a própria; admin conclui ou desfaz qualquer uma
- `POST /tarefas`, `PATCH /tarefas/:id`, `DELETE /tarefas/:id`: só administrador

Implementado no **Dia 11**.
