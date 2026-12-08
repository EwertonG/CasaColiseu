-- AlterTable
ALTER TABLE "itens_casa" ADD COLUMN "quantidade" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "unidade" TEXT NOT NULL DEFAULT 'unidade',
ADD COLUMN "minimo" INTEGER NOT NULL DEFAULT 1;

UPDATE "itens_casa" SET "quantidade" = CASE WHEN "em_falta" THEN 0 ELSE 1 END;

ALTER TABLE "itens_casa" DROP COLUMN "em_falta";
