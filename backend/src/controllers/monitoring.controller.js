const fs = require('fs');
const path = require('path');
const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const uploadDir = path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');

const VALID_PERIODES = [];
for (let tahun = 1; tahun <= 5; tahun += 1) {
  for (let tw = 1; tw <= 4; tw += 1) {
    VALID_PERIODES.push(`TAHUN_${tahun}_TW_${tw}`);
  }
}

const FILE_FIELD_MAP = {
  outcome: 'fileOutcome',
  keuangan: 'fileKeuangan',
  pendukung: 'dokumenPendukungFile',
};

function deletePhysicalFile(filePath) {
  if (!filePath) return;
  const fullPath = path.join(uploadDir, path.basename(filePath));
  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') console.error('Gagal hapus file fisik:', err.message);
  });
}

function getUploadedFilename(req, fieldName) {
  return req.files?.[fieldName]?.[0]?.filename || null;
}

function cleanupUploadedFiles(req) {
  Object.values(FILE_FIELD_MAP).forEach((fieldName) => {
    const filename = getUploadedFilename(req, fieldName);
    if (filename) deletePhysicalFile(filename);
  });
}

function validHttpUrl(value) {
  try {
    const url = new URL(String(value).trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function normalizeOptionalText(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value ?? '').trim();
  return trimmed || null;
}

function parseOptionalNumber(value) {
  if (value === undefined) return { valid: true, value: undefined };
  if (value === null || String(value).trim() === '') return { valid: true, value: null };
  const num = Number(String(value).trim());
  if (!Number.isFinite(num) || num < 0) return { valid: false };
  return { valid: true, value: num };
}

function parseDate(value) {
  if (value === undefined) return { valid: true, value: undefined };
  if (value === null || String(value).trim() === '') return { valid: true, value: null };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { valid: false };
  return { valid: true, value: parsed };
}

function isTruthyFlag(value) {
  return value === true || value === 'true' || value === '1';
}

const getProgramMonitorings = asyncHandler(async (req, res) => {
  const programId = Number(req.params.id);
  if (!Number.isInteger(programId) || programId < 1) {
    return sendError(res, 400, 'ID program tidak valid');
  }

  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const monitorings = await prisma.monitoring.findMany({
    where: { programId },
    include: { petugas: { select: { id: true, name: true } } },
    orderBy: [{ tanggalMonitoring: 'desc' }, { createdAt: 'desc' }],
  });

  return success(res, 200, 'Data monitoring berhasil diambil', monitorings);
});

const getMonitoringFile = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const fieldKey = String(req.params.field || '').trim().toLowerCase();
  const column = FILE_FIELD_MAP[fieldKey];

  if (!Number.isInteger(id) || id < 1) {
    return sendError(res, 400, 'ID monitoring tidak valid');
  }
  if (!column) {
    return sendError(res, 400, 'Jenis lampiran monitoring tidak valid');
  }

  const monitoring = await prisma.monitoring.findUnique({
    where: { id },
    select: { id: true, [column]: true },
  });

  if (!monitoring || !monitoring[column]) {
    return sendError(res, 404, 'File lampiran monitoring tidak ditemukan');
  }

  const filename = path.basename(monitoring[column]);
  const fullPath = path.join(uploadDir, filename);
  if (!fs.existsSync(fullPath)) {
    return sendError(res, 404, 'File fisik lampiran monitoring tidak ditemukan');
  }

  res.setHeader('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`);
  return res.sendFile(fullPath);
});

const createMonitoring = asyncHandler(async (req, res) => {
  const programId = Number(req.params.id);
  if (!Number.isInteger(programId) || programId < 1) {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'ID program tidak valid');
  }

  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) {
    cleanupUploadedFiles(req);
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const periode = String(req.body.periode || '').trim().toUpperCase();
  if (!VALID_PERIODES.includes(periode)) {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'Periode monitoring tidak valid (harus Tahun ke-1 s.d. ke-5, Triwulan 1–4)');
  }

  const duplicate = await prisma.monitoring.findFirst({
    where: { programId, periode },
    select: { id: true },
  });
  if (duplicate) {
    cleanupUploadedFiles(req);
    return sendError(
      res,
      409,
      'Data monitoring untuk periode ini sudah ada. Silakan edit data pada periode tersebut.',
    );
  }

  const parsedTanggal = parseDate(req.body.tanggalMonitoring);
  if (!parsedTanggal.valid || !parsedTanggal.value) {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'Tanggal monitoring wajib diisi dengan format yang valid');
  }

  const statusKeberlanjutan = String(req.body.statusKeberlanjutan || '').trim();
  const output = String(req.body.output || '').trim();
  const outcome = String(req.body.outcome || '').trim();

  if (!statusKeberlanjutan) {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'Status keberlanjutan wajib diisi');
  }
  if (!output) {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'Output program wajib diisi');
  }
  if (!outcome) {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'Outcome program wajib diisi');
  }

  const parsedOmset = parseOptionalNumber(req.body.omset);
  if (!parsedOmset.valid) {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'Omset harus berupa angka valid dan tidak boleh negatif');
  }

  const uploadedOutcome = getUploadedFilename(req, 'fileOutcome');
  const uploadedKeuangan = getUploadedFilename(req, 'fileKeuangan');
  const uploadedPendukung = getUploadedFilename(req, 'dokumenPendukungFile');

  const rawType = String(req.body.dokumenPendukungType || '').trim().toUpperCase();
  const rawUrl = normalizeOptionalText(req.body.dokumenPendukung);

  let dokumenPendukungType = null;
  let dokumenPendukungFile = null;
  let dokumenPendukung = null;
  let unusedPendukungFile = null;

  if (rawType && rawType !== 'FILE' && rawType !== 'LINK') {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'Tipe dokumen pendukung harus FILE atau LINK');
  }

  if (rawType === 'FILE' || (!rawType && uploadedPendukung)) {
    if (uploadedPendukung) {
      dokumenPendukungType = 'FILE';
      dokumenPendukungFile = uploadedPendukung;
    }
  } else if (rawType === 'LINK' || (!rawType && rawUrl)) {
    if (uploadedPendukung) unusedPendukungFile = uploadedPendukung;
    if (rawUrl) {
      if (!validHttpUrl(rawUrl)) {
        cleanupUploadedFiles(req);
        return sendError(res, 400, 'Link dokumen pendukung harus berupa URL http:// atau https://');
      }
      if (rawUrl.length > 2000) {
        cleanupUploadedFiles(req);
        return sendError(res, 400, 'Link dokumen pendukung terlalu panjang');
      }
      dokumenPendukungType = 'LINK';
      dokumenPendukung = rawUrl;
    }
  } else if (uploadedPendukung) {
    unusedPendukungFile = uploadedPendukung;
  }

  let monitoring;
  try {
    monitoring = await prisma.monitoring.create({
      data: {
        programId,
        periode,
        tanggalMonitoring: parsedTanggal.value,
        statusKeberlanjutan,
        petugasId: req.user.id,
        output,
        outcome,
        fileOutcome: uploadedOutcome,
        omset: parsedOmset.value ?? null,
        catatanKeuangan: normalizeOptionalText(req.body.catatanKeuangan) ?? null,
        fileKeuangan: uploadedKeuangan,
        kendala: normalizeOptionalText(req.body.kendala) ?? null,
        tindakLanjut: normalizeOptionalText(req.body.tindakLanjut) ?? null,
        dokumenPendukungType,
        dokumenPendukungFile,
        dokumenPendukung,
      },
      include: { petugas: { select: { id: true, name: true } } },
    });
  } catch (err) {
    cleanupUploadedFiles(req);
    if (err.code === 'P2002') {
      return sendError(
        res,
        409,
        'Data monitoring untuk periode ini sudah ada. Silakan edit data pada periode tersebut.',
      );
    }
    throw err;
  }

  if (unusedPendukungFile) deletePhysicalFile(unusedPendukungFile);

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'CREATE',
      entity: 'Monitoring',
      entityId: monitoring.id,
      detail: `Menambah data monitoring (${periode} · ${statusKeberlanjutan}) untuk program #${programId}`,
    },
  });

  return success(res, 201, 'Data monitoring berhasil ditambahkan', monitoring);
});

const updateMonitoring = asyncHandler(async (req, res) => {
  const monitoringId = Number(req.params.id);
  if (!Number.isInteger(monitoringId) || monitoringId < 1) {
    cleanupUploadedFiles(req);
    return sendError(res, 400, 'ID monitoring tidak valid');
  }

  const existing = await prisma.monitoring.findUnique({ where: { id: monitoringId } });
  if (!existing) {
    cleanupUploadedFiles(req);
    return sendError(res, 404, 'Data monitoring tidak ditemukan');
  }

  const dataToUpdate = {};
  const filesToDeleteAfterSave = [];
  const unusedUploadedFiles = [];

  if (req.body.periode !== undefined) {
    const periode = String(req.body.periode || '').trim().toUpperCase();
    if (!VALID_PERIODES.includes(periode)) {
      cleanupUploadedFiles(req);
      return sendError(res, 400, 'Periode monitoring tidak valid (harus Tahun ke-1 s.d. ke-5, Triwulan 1–4)');
    }

    if (periode !== existing.periode) {
      const duplicate = await prisma.monitoring.findFirst({
        where: {
          programId: existing.programId,
          periode,
          id: { not: monitoringId },
        },
        select: { id: true },
      });
      if (duplicate) {
        cleanupUploadedFiles(req);
        return sendError(
          res,
          409,
          'Periode tersebut sudah memiliki data monitoring. Pilih periode lain yang masih kosong.',
        );
      }
    }

    dataToUpdate.periode = periode;
  }

  if (req.body.tanggalMonitoring !== undefined) {
    const parsedTanggal = parseDate(req.body.tanggalMonitoring);
    if (!parsedTanggal.valid || !parsedTanggal.value) {
      cleanupUploadedFiles(req);
      return sendError(res, 400, 'Tanggal monitoring wajib diisi dengan format yang valid');
    }
    dataToUpdate.tanggalMonitoring = parsedTanggal.value;
  }

  if (req.body.statusKeberlanjutan !== undefined) {
    const status = String(req.body.statusKeberlanjutan || '').trim();
    if (!status) {
      cleanupUploadedFiles(req);
      return sendError(res, 400, 'Status keberlanjutan wajib diisi');
    }
    dataToUpdate.statusKeberlanjutan = status;
  }

  if (req.body.output !== undefined) {
    const output = String(req.body.output || '').trim();
    if (!output) {
      cleanupUploadedFiles(req);
      return sendError(res, 400, 'Output program wajib diisi');
    }
    dataToUpdate.output = output;
  }

  if (req.body.outcome !== undefined) {
    const outcome = String(req.body.outcome || '').trim();
    if (!outcome) {
      cleanupUploadedFiles(req);
      return sendError(res, 400, 'Outcome program wajib diisi');
    }
    dataToUpdate.outcome = outcome;
  }

  if (req.body.omset !== undefined) {
    const parsedOmset = parseOptionalNumber(req.body.omset);
    if (!parsedOmset.valid) {
      cleanupUploadedFiles(req);
      return sendError(res, 400, 'Omset harus berupa angka valid dan tidak boleh negatif');
    }
    dataToUpdate.omset = parsedOmset.value;
  }

  ['catatanKeuangan', 'kendala', 'tindakLanjut'].forEach((field) => {
    if (req.body[field] !== undefined) {
      dataToUpdate[field] = normalizeOptionalText(req.body[field]);
    }
  });

  const uploadedOutcome = getUploadedFilename(req, 'fileOutcome');
  if (uploadedOutcome) {
    dataToUpdate.fileOutcome = uploadedOutcome;
    if (existing.fileOutcome && existing.fileOutcome !== uploadedOutcome) {
      filesToDeleteAfterSave.push(existing.fileOutcome);
    }
  } else if (isTruthyFlag(req.body.removeFileOutcome)) {
    dataToUpdate.fileOutcome = null;
    if (existing.fileOutcome) filesToDeleteAfterSave.push(existing.fileOutcome);
  }

  const uploadedKeuangan = getUploadedFilename(req, 'fileKeuangan');
  if (uploadedKeuangan) {
    dataToUpdate.fileKeuangan = uploadedKeuangan;
    if (existing.fileKeuangan && existing.fileKeuangan !== uploadedKeuangan) {
      filesToDeleteAfterSave.push(existing.fileKeuangan);
    }
  } else if (isTruthyFlag(req.body.removeFileKeuangan)) {
    dataToUpdate.fileKeuangan = null;
    if (existing.fileKeuangan) filesToDeleteAfterSave.push(existing.fileKeuangan);
  }

  const uploadedPendukung = getUploadedFilename(req, 'dokumenPendukungFile');
  const hasTypeInput = req.body.dokumenPendukungType !== undefined;
  const rawType = hasTypeInput ? String(req.body.dokumenPendukungType || '').trim().toUpperCase() : undefined;
  const rawUrl = normalizeOptionalText(req.body.dokumenPendukung);

  if (isTruthyFlag(req.body.removeDokumenPendukung)) {
    dataToUpdate.dokumenPendukungType = null;
    dataToUpdate.dokumenPendukungFile = null;
    dataToUpdate.dokumenPendukung = null;
    if (existing.dokumenPendukungFile) filesToDeleteAfterSave.push(existing.dokumenPendukungFile);
    if (uploadedPendukung) unusedUploadedFiles.push(uploadedPendukung);
  } else if (hasTypeInput || uploadedPendukung || req.body.dokumenPendukung !== undefined) {
    if (rawType && rawType !== 'FILE' && rawType !== 'LINK') {
      cleanupUploadedFiles(req);
      return sendError(res, 400, 'Tipe dokumen pendukung harus FILE atau LINK');
    }

    if (rawType === 'FILE' || (rawType === undefined && uploadedPendukung)) {
      if (uploadedPendukung) {
        dataToUpdate.dokumenPendukungType = 'FILE';
        dataToUpdate.dokumenPendukungFile = uploadedPendukung;
        dataToUpdate.dokumenPendukung = null;
        if (existing.dokumenPendukungFile && existing.dokumenPendukungFile !== uploadedPendukung) {
          filesToDeleteAfterSave.push(existing.dokumenPendukungFile);
        }
      } else if (existing.dokumenPendukungFile) {
        dataToUpdate.dokumenPendukungType = 'FILE';
        dataToUpdate.dokumenPendukung = null;
      } else {
        dataToUpdate.dokumenPendukungType = null;
        dataToUpdate.dokumenPendukungFile = null;
        dataToUpdate.dokumenPendukung = null;
      }
    } else if (
      rawType === 'LINK'
      || (rawType === undefined && req.body.dokumenPendukung !== undefined && (rawUrl || existing.dokumenPendukungType === 'LINK'))
    ) {
      if (uploadedPendukung) unusedUploadedFiles.push(uploadedPendukung);
      if (rawUrl) {
        if (!validHttpUrl(rawUrl)) {
          cleanupUploadedFiles(req);
          return sendError(res, 400, 'Link dokumen pendukung harus berupa URL http:// atau https://');
        }
        if (rawUrl.length > 2000) {
          cleanupUploadedFiles(req);
          return sendError(res, 400, 'Link dokumen pendukung terlalu panjang');
        }
        dataToUpdate.dokumenPendukungType = 'LINK';
        dataToUpdate.dokumenPendukung = rawUrl;
        dataToUpdate.dokumenPendukungFile = null;
        if (existing.dokumenPendukungFile) filesToDeleteAfterSave.push(existing.dokumenPendukungFile);
      } else {
        dataToUpdate.dokumenPendukungType = null;
        dataToUpdate.dokumenPendukung = null;
        dataToUpdate.dokumenPendukungFile = null;
        if (existing.dokumenPendukungFile) filesToDeleteAfterSave.push(existing.dokumenPendukungFile);
      }
    } else if (rawType === '') {
      dataToUpdate.dokumenPendukungType = null;
      dataToUpdate.dokumenPendukungFile = null;
      dataToUpdate.dokumenPendukung = null;
      if (existing.dokumenPendukungFile) filesToDeleteAfterSave.push(existing.dokumenPendukungFile);
      if (uploadedPendukung) unusedUploadedFiles.push(uploadedPendukung);
    }
  }

  let updated;
  try {
    updated = await prisma.monitoring.update({
      where: { id: monitoringId },
      data: dataToUpdate,
      include: { petugas: { select: { id: true, name: true } } },
    });
  } catch (err) {
    cleanupUploadedFiles(req);
    if (err.code === 'P2002') {
      return sendError(
        res,
        409,
        'Periode tersebut sudah memiliki data monitoring. Pilih periode lain yang masih kosong.',
      );
    }
    throw err;
  }

  [...filesToDeleteAfterSave, ...unusedUploadedFiles].forEach(deletePhysicalFile);

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'UPDATE',
      entity: 'Monitoring',
      entityId: updated.id,
      detail: `Mengubah data monitoring #${updated.id} (${updated.periode})`,
    },
  });

  return success(res, 200, 'Data monitoring berhasil diperbarui', updated);
});

const deleteMonitoring = asyncHandler(async (req, res) => {
  const monitoringId = Number(req.params.id);
  if (!Number.isInteger(monitoringId) || monitoringId < 1) {
    return sendError(res, 400, 'ID monitoring tidak valid');
  }

  const existing = await prisma.monitoring.findUnique({ where: { id: monitoringId } });
  if (!existing) {
    return sendError(res, 404, 'Data monitoring tidak ditemukan');
  }

  await prisma.monitoring.delete({ where: { id: monitoringId } });

  [existing.fileOutcome, existing.fileKeuangan, existing.dokumenPendukungFile]
    .forEach(deletePhysicalFile);

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'DELETE',
      entity: 'Monitoring',
      entityId: monitoringId,
      detail: `Menghapus data monitoring #${monitoringId} (${existing.periode})`,
    },
  });

  return success(res, 200, 'Data monitoring berhasil dihapus');
});

module.exports = {
  VALID_PERIODES,
  getProgramMonitorings,
  getMonitoringFile,
  createMonitoring,
  updateMonitoring,
  deleteMonitoring,
};
