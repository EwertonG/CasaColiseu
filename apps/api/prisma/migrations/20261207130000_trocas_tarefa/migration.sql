-- CreateTable
CREATE TABLE "pedidos_troca_tarefa" (
    "id" TEXT NOT NULL,
    "solicitante_id" TEXT NOT NULL,
    "destinatario_id" TEXT NOT NULL,
    "tarefa_solicitante_id" TEXT NOT NULL,
    "tarefa_destinatario_id" TEXT NOT NULL,
    "status" "StatusTroca" NOT NULL DEFAULT 'PENDENTE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pedidos_troca_tarefa_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "pedidos_troca_tarefa" ADD CONSTRAINT "pedidos_troca_tarefa_solicitante_id_fkey" FOREIGN KEY ("solicitante_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_troca_tarefa" ADD CONSTRAINT "pedidos_troca_tarefa_destinatario_id_fkey" FOREIGN KEY ("destinatario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_troca_tarefa" ADD CONSTRAINT "pedidos_troca_tarefa_tarefa_solicitante_id_fkey" FOREIGN KEY ("tarefa_solicitante_id") REFERENCES "tarefas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_troca_tarefa" ADD CONSTRAINT "pedidos_troca_tarefa_tarefa_destinatario_id_fkey" FOREIGN KEY ("tarefa_destinatario_id") REFERENCES "tarefas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

