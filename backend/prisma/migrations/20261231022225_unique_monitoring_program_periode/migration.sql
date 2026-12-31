/*
  Warnings:

  - A unique constraint covering the columns `[program_id,periode]` on the table `monitorings` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "monitorings_program_id_periode_key" ON "monitorings"("program_id", "periode");
