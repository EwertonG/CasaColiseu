-- CreateEnum
CREATE TYPE "TipoContaFixa" AS ENUM ('ALUGUEL', 'LUZ', 'AGUA', 'INTERNET', 'CAIXINHA');

-- CreateEnum
CREATE TYPE "StatusFechamento" AS ENUM ('ABERTO', 'FECHADO');

-- CreateTable
CREATE TABLE "fechamentos" (
    "id" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "status" "StatusFechamento" NOT NULL DEFAULT 'ABERTO',
    "fechado_em" TIMESTAMP(3),
    "resultado" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fechamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contas_fixas" (
    "id" TEXT NOT NULL,
    "fechamento_id" TEXT NOT NULL,
    "tipo" "TipoContaFixa" NOT NULL,
    "valor" INTEGER NOT NULL,

    CONSTRAINT "contas_fixas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participacoes_contas" (
    "conta_id" TEXT NOT NULL,
    "morador_id" TEXT NOT NULL,
    "valor_fixo" INTEGER,

    CONSTRAINT "participacoes_contas_pkey" PRIMARY KEY ("conta_id","morador_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fechamentos_ano_mes_key" ON "fechamentos"("ano", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "contas_fixas_fechamento_id_tipo_key" ON "contas_fixas"("fechamento_id", "tipo");

-- AddForeignKey
ALTER TABLE "contas_fixas" ADD CONSTRAINT "contas_fixas_fechamento_id_fkey" FOREIGN KEY ("fechamento_id") REFERENCES "fechamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participacoes_contas" ADD CONSTRAINT "participacoes_contas_conta_id_fkey" FOREIGN KEY ("conta_id") REFERENCES "contas_fixas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participacoes_contas" ADD CONSTRAINT "participacoes_contas_morador_id_fkey" FOREIGN KEY ("morador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

