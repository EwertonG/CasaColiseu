-- CreateTable
CREATE TABLE "itens_casa" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "em_falta" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "itens_casa_pkey" PRIMARY KEY ("id")
);
