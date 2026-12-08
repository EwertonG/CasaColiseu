-- AlterTable
ALTER TABLE "tarefas" ADD COLUMN     "rodizio" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "rodizio_tarefas" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "dias_semana" INTEGER[],
    "posicao" INTEGER NOT NULL,

    CONSTRAINT "rodizio_tarefas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rodizio_moradores" (
    "morador_id" TEXT NOT NULL,
    "posicao" INTEGER NOT NULL,

    CONSTRAINT "rodizio_moradores_pkey" PRIMARY KEY ("morador_id")
);

-- CreateTable
CREATE TABLE "config_rodizio" (
    "id" TEXT NOT NULL DEFAULT 'unica',
    "semana_referencia" DATE NOT NULL,
    "vale_a_partir_de" DATE NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "config_rodizio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "semanas_rodizio" (
    "semana" DATE NOT NULL,
    "gerada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "semanas_rodizio_pkey" PRIMARY KEY ("semana")
);

-- AddForeignKey
ALTER TABLE "rodizio_moradores" ADD CONSTRAINT "rodizio_moradores_morador_id_fkey" FOREIGN KEY ("morador_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

