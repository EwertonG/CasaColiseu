-- CreateTable
CREATE TABLE "acertos_mes" (
    "fechamento_id" TEXT NOT NULL,
    "morador_id" TEXT NOT NULL,
    "acertado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "acertos_mes_pkey" PRIMARY KEY ("fechamento_id","morador_id")
);

-- CreateTable
CREATE TABLE "configuracao_pix" (
    "id" TEXT NOT NULL DEFAULT 'unica',
    "nome_recebedor" TEXT NOT NULL,
    "chave_pix" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracao_pix_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "acertos_mes" ADD CONSTRAINT "acertos_mes_fechamento_id_fkey" FOREIGN KEY ("fechamento_id") REFERENCES "fechamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "acertos_mes" ADD CONSTRAINT "acertos_mes_morador_id_fkey" FOREIGN KEY ("morador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

