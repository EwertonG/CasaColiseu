-- CreateEnum
CREATE TYPE "AcaoDocumento" AS ENUM ('ENVIADO', 'RENOMEADO', 'MOVIDO', 'EXCLUIDO');

-- CreateTable
CREATE TABLE "pastas" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "pasta_pai_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pastas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documentos" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "nome_original" TEXT NOT NULL,
    "caminho_arquivo" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "pasta_id" TEXT,
    "enviado_por_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historico_documentos" (
    "id" TEXT NOT NULL,
    "documento_id" TEXT,
    "nome_documento" TEXT NOT NULL,
    "acao" "AcaoDocumento" NOT NULL,
    "valor_anterior" TEXT,
    "valor_novo" TEXT,
    "detalhe" TEXT,
    "usuario_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historico_documentos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pastas_pasta_pai_id_idx" ON "pastas"("pasta_pai_id");

-- CreateIndex
CREATE INDEX "documentos_pasta_id_idx" ON "documentos"("pasta_id");

-- CreateIndex
CREATE INDEX "documentos_created_at_idx" ON "documentos"("created_at");

-- CreateIndex
CREATE INDEX "historico_documentos_created_at_idx" ON "historico_documentos"("created_at");

-- AddForeignKey
ALTER TABLE "pastas" ADD CONSTRAINT "pastas_pasta_pai_id_fkey" FOREIGN KEY ("pasta_pai_id") REFERENCES "pastas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_pasta_id_fkey" FOREIGN KEY ("pasta_id") REFERENCES "pastas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_enviado_por_id_fkey" FOREIGN KEY ("enviado_por_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_documentos" ADD CONSTRAINT "historico_documentos_documento_id_fkey" FOREIGN KEY ("documento_id") REFERENCES "documentos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_documentos" ADD CONSTRAINT "historico_documentos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
