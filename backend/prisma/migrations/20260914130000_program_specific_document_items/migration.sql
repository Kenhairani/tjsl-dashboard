PRAGMA foreign_keys=OFF;

CREATE TABLE "new_document_types" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "kategori" TEXT NOT NULL,
  "nama_dokumen" TEXT NOT NULL,
  "urutan" INTEGER NOT NULL,
  "is_required" BOOLEAN NOT NULL DEFAULT true,
  "program_id" INTEGER,
  CONSTRAINT "document_types_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "new_document_types" ("id", "kategori", "nama_dokumen", "urutan", "is_required", "program_id")
SELECT "id", "kategori", "nama_dokumen", "urutan", "is_required", NULL
FROM "document_types";

DROP TABLE "document_types";
ALTER TABLE "new_document_types" RENAME TO "document_types";

CREATE INDEX "document_types_program_id_idx" ON "document_types"("program_id");

PRAGMA foreign_keys=ON;
