/*
  Warnings:

  - You are about to drop the column `catatan` on the `monitorings` table. All the data in the column will be lost.
  - You are about to drop the column `hasil_monitoring` on the `monitorings` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "document_types_program_id_idx";

-- CreateTable
CREATE TABLE "document_items" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "document_id" INTEGER NOT NULL,
    "judul" TEXT,
    "source_type" TEXT NOT NULL,
    "file_path" TEXT,
    "external_url" TEXT,
    "uploaded_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uploaded_by" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "document_items_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "document_items_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_monitorings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "program_id" INTEGER NOT NULL,
    "periode" TEXT NOT NULL DEFAULT 'TAHUN_1_TW_1',
    "tanggal_monitoring" DATETIME,
    "status_keberlanjutan" TEXT,
    "petugas_id" INTEGER,
    "output" TEXT,
    "outcome" TEXT,
    "file_outcome" TEXT,
    "omset" REAL,
    "catatan_keuangan" TEXT,
    "file_keuangan" TEXT,
    "kendala" TEXT,
    "tindak_lanjut" TEXT,
    "dokumen_pendukung_type" TEXT,
    "dokumen_pendukung_file" TEXT,
    "dokumen_pendukung" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "monitorings_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "monitorings_petugas_id_fkey" FOREIGN KEY ("petugas_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_monitorings" ("created_at", "dokumen_pendukung", "id", "periode", "petugas_id", "program_id", "tanggal_monitoring", "tindak_lanjut", "updated_at") SELECT "created_at", "dokumen_pendukung", "id", "periode", "petugas_id", "program_id", "tanggal_monitoring", "tindak_lanjut", "updated_at" FROM "monitorings";
DROP TABLE "monitorings";
ALTER TABLE "new_monitorings" RENAME TO "monitorings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
