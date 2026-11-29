-- CreateEnum
CREATE TYPE "StatusTroca" AS ENUM ('PENDENTE', 'ACEITO', 'RECUSADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "pedidos_troca" (
    "id" TEXT NOT NULL,
    "solicitante_id" TEXT NOT NULL,
    "destinatario_id" TEXT NOT NULL,
    "dia_solicitante" DATE NOT NULL,
    "dia_destinatario" DATE NOT NULL,
    "status" "StatusTroca" NOT NULL DEFAULT 'PENDENTE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pedidos_troca_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "pedidos_troca" ADD CONSTRAINT "pedidos_troca_solicitante_id_fkey" FOREIGN KEY ("solicitante_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos_troca" ADD CONSTRAINT "pedidos_troca_destinatario_id_fkey" FOREIGN KEY ("destinatario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
