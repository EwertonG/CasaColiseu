-- CreateTable
CREATE TABLE "escala_padrao" (
    "id" TEXT NOT NULL,
    "dia_semana" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "escala_padrao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dias_maquina" (
    "id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dias_maquina_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_EscalaPadraoToUser" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_EscalaPadraoToUser_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_DiaMaquinaToUser" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_DiaMaquinaToUser_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "escala_padrao_dia_semana_key" ON "escala_padrao"("dia_semana");

-- CreateIndex
CREATE UNIQUE INDEX "dias_maquina_data_key" ON "dias_maquina"("data");

-- CreateIndex
CREATE INDEX "_EscalaPadraoToUser_B_index" ON "_EscalaPadraoToUser"("B");

-- CreateIndex
CREATE INDEX "_DiaMaquinaToUser_B_index" ON "_DiaMaquinaToUser"("B");

-- AddForeignKey
ALTER TABLE "_EscalaPadraoToUser" ADD CONSTRAINT "_EscalaPadraoToUser_A_fkey" FOREIGN KEY ("A") REFERENCES "escala_padrao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_EscalaPadraoToUser" ADD CONSTRAINT "_EscalaPadraoToUser_B_fkey" FOREIGN KEY ("B") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DiaMaquinaToUser" ADD CONSTRAINT "_DiaMaquinaToUser_A_fkey" FOREIGN KEY ("A") REFERENCES "dias_maquina"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DiaMaquinaToUser" ADD CONSTRAINT "_DiaMaquinaToUser_B_fkey" FOREIGN KEY ("B") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
