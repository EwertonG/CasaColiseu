-- CreateEnum
CREATE TYPE "StatusNotinha" AS ENUM ('AGUARDANDO', 'APROVADA', 'RECUSADA');

-- CreateTable
CREATE TABLE "notinhas" (
    "id" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "valor" INTEGER NOT NULL,
    "data" DATE NOT NULL,
    "paga_pela_caixinha" BOOLEAN NOT NULL DEFAULT false,
    "pagador_id" TEXT,
    "enviada_por_id" TEXT NOT NULL,
    "convidados" INTEGER NOT NULL DEFAULT 0,
    "observacao_convidados" TEXT,
    "parcelas" INTEGER NOT NULL DEFAULT 1,
    "status" "StatusNotinha" NOT NULL DEFAULT 'AGUARDANDO',
    "decidida_em" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notinhas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participacoes_notinhas" (
    "notinha_id" TEXT NOT NULL,
    "morador_id" TEXT NOT NULL,
    "cotas" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "participacoes_notinhas_pkey" PRIMARY KEY ("notinha_id","morador_id")
);

-- CreateTable
CREATE TABLE "parcelas_notinhas" (
    "id" TEXT NOT NULL,
    "notinha_id" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "fechamento_id" TEXT NOT NULL,
    "valor" INTEGER NOT NULL,

    CONSTRAINT "parcelas_notinhas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notinhas_status_idx" ON "notinhas"("status");

-- CreateIndex
CREATE UNIQUE INDEX "parcelas_notinhas_notinha_id_numero_key" ON "parcelas_notinhas"("notinha_id", "numero");

-- AddForeignKey
ALTER TABLE "notinhas" ADD CONSTRAINT "notinhas_pagador_id_fkey" FOREIGN KEY ("pagador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notinhas" ADD CONSTRAINT "notinhas_enviada_por_id_fkey" FOREIGN KEY ("enviada_por_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participacoes_notinhas" ADD CONSTRAINT "participacoes_notinhas_notinha_id_fkey" FOREIGN KEY ("notinha_id") REFERENCES "notinhas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participacoes_notinhas" ADD CONSTRAINT "participacoes_notinhas_morador_id_fkey" FOREIGN KEY ("morador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parcelas_notinhas" ADD CONSTRAINT "parcelas_notinhas_notinha_id_fkey" FOREIGN KEY ("notinha_id") REFERENCES "notinhas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parcelas_notinhas" ADD CONSTRAINT "parcelas_notinhas_fechamento_id_fkey" FOREIGN KEY ("fechamento_id") REFERENCES "fechamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

