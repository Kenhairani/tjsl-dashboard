-- CreateTable
CREATE TABLE "users" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "must_change_password" BOOLEAN NOT NULL DEFAULT true,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" DATETIME,
    "password_changed_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "programs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tahun" INTEGER NOT NULL,
    "no_surat" TEXT,
    "jenis_program" TEXT NOT NULL,
    "judul_program" TEXT NOT NULL,
    "status_program" TEXT NOT NULL DEFAULT 'BELUM LENGKAP',
    "status_pengajuan" TEXT NOT NULL DEFAULT 'BELUM ADA PROGRES',
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "unit_pelaksana" TEXT,
    "pilar_pembangunan" TEXT,
    "kegiatan_utama" TEXT,
    "sub_kegiatan_utama" TEXT,
    "satuan_ukur" TEXT,
    "jumlah_output" INTEGER,
    "pm_laki_laki" INTEGER,
    "pm_perempuan" INTEGER,
    "lembaga_pemohon" TEXT,
    "bulan_realisasi" TEXT,
    "created_by" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "programs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "applicants" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "program_id" INTEGER NOT NULL,
    "nama_pemohon" TEXT,
    "alamat" TEXT,
    "npwp" TEXT,
    "telepon" TEXT,
    "penanggung_jawab" TEXT,
    "nik" TEXT,
    "jabatan_pj" TEXT,
    CONSTRAINT "applicants_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "program_proposals" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "program_id" INTEGER NOT NULL,
    "nomor_proposal" TEXT,
    "tanggal_proposal" DATETIME,
    "asal_proposal" TEXT,
    "tanggal_persetujuan" DATETIME,
    "catatan_tambahan" TEXT,
    "catatan_tindak_lanjut" TEXT,
    "nominal_bantuan" REAL,
    "nomor_persetujuan" TEXT,
    "tahun_persetujuan" INTEGER,
    CONSTRAINT "program_proposals_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "program_requests" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "program_id" INTEGER NOT NULL,
    "jumlah_usulan_bantuan" REAL,
    "uraian_permohonan" TEXT,
    "jenis_program_detail" TEXT,
    "disposisi_referensi" TEXT,
    "jumlah_bantuan" REAL,
    "termin_1" REAL,
    CONSTRAINT "program_requests_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "impact_evaluations" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "program_id" INTEGER NOT NULL,
    "program_induk" TEXT,
    "sasaran_sdgs" TEXT,
    "manfaat_beneficiaries" TEXT,
    "manfaat_pln_tpb" TEXT,
    CONSTRAINT "impact_evaluations_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "program_signatures" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "program_id" INTEGER NOT NULL,
    "jabatan_ttd" TEXT,
    "nama_ttd" TEXT,
    "kota_ttd" TEXT,
    "tanggal_ttd" DATETIME,
    CONSTRAINT "program_signatures_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "document_types" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kategori" TEXT NOT NULL,
    "nama_dokumen" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "documents" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "program_id" INTEGER NOT NULL,
    "document_type_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'BELUM_ADA',
    "source_type" TEXT,
    "file_path" TEXT,
    "external_url" TEXT,
    "uploaded_at" DATETIME,
    "uploaded_by" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "documents_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "documents_document_type_id_fkey" FOREIGN KEY ("document_type_id") REFERENCES "document_types" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "monitorings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "program_id" INTEGER NOT NULL,
    "periode" TEXT NOT NULL DEFAULT 'TAHUN_INI',
    "tanggal_monitoring" DATETIME,
    "petugas_id" INTEGER,
    "hasil_monitoring" TEXT,
    "catatan" TEXT,
    "tindak_lanjut" TEXT,
    "dokumen_pendukung" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "monitorings_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "monitorings_petugas_id_fkey" FOREIGN KEY ("petugas_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "user_id" INTEGER,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" INTEGER,
    "detail" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "applicants_program_id_key" ON "applicants"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "program_proposals_program_id_key" ON "program_proposals"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "program_requests_program_id_key" ON "program_requests"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "impact_evaluations_program_id_key" ON "impact_evaluations"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "program_signatures_program_id_key" ON "program_signatures"("program_id");

-- CreateIndex
CREATE UNIQUE INDEX "documents_program_id_document_type_id_key" ON "documents"("program_id", "document_type_id");
