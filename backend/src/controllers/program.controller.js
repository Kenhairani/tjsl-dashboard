const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { calculateProgramStatus, ensureDocumentChecklist, refreshProgramStatus } = require('../services/programStatus.service');

function parseProgramId(rawId) {
  const num = Number(rawId);
  return Number.isInteger(num) && num >= 1 ? num : null;
}

function parseOptionalNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isNaN(num) ? null : num;
}

const getPrograms = asyncHandler(async (req, res) => {
  const {
    search, tahun, jenis, status, unit, page = 1, limit = 10,
  } = req.query;

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);

  const where = { isArchived: req.query.includeArchived === 'true' ? undefined : false };

  if (search && String(search).trim()) {
    const keyword = String(search).trim();
    where.OR = [
      { judulProgram: { contains: keyword } },
      { noSurat: { contains: keyword } },
      { lembagaPemohon: { contains: keyword } },
    ];
  }

  if (tahun) {
    const parsedTahun = parseInt(String(tahun).trim(), 10);
    if (!Number.isNaN(parsedTahun)) {
      where.tahun = parsedTahun;
    }
  }

  if (jenis && String(jenis).trim()) {
    where.jenisProgram = { contains: String(jenis).trim() };
  }

  if (unit && String(unit).trim()) {
    where.unitPelaksana = { contains: String(unit).trim() };
  }

  if (status === 'LENGKAP') {
    where.statusProgram = 'LENGKAP';
  } else if (status === 'BELUM_LENGKAP') {
    where.statusProgram = { contains: 'BELUM LENGKAP' };
  }

  if (req.query.statusPengajuan && String(req.query.statusPengajuan).trim()) {
    where.statusPengajuan = String(req.query.statusPengajuan).trim();
  }

  const [total, programs] = await Promise.all([
    prisma.program.count({ where }),
    prisma.program.findMany({
      where,
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, tahun: true, noSurat: true, jenisProgram: true,
        judulProgram: true, statusProgram: true, statusPengajuan: true,
        unitPelaksana: true, isArchived: true, createdAt: true,
      },
    }),
  ]);

  return success(res, 200, 'Daftar program berhasil diambil', programs, {
    page: pageNum,
    limit: limitNum,
    total,
    totalPages: Math.max(Math.ceil(total / limitNum), 1),
  });
});

const getProgramById = asyncHandler(async (req, res) => {
  const programId = parseProgramId(req.params.id);
  if (!programId) {
    return sendError(res, 400, 'ID program tidak valid');
  }

  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true },
  });

  if (!program) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  await ensureDocumentChecklist(programId);
  await refreshProgramStatus(programId);

  const refreshed = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      applicant: true,
      proposal: true,
      request: true,
      impactEvaluation: true,
      signature: true,
      documents: {
        include: {
          documentType: true,
          uploadedBy: { select: { id: true, name: true } },
          items: {
            include: { uploadedBy: { select: { id: true, name: true } } },
            orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
          },
        },
        orderBy: { documentType: { urutan: 'asc' } },
      },
      monitorings: {
        include: { petugas: { select: { id: true, name: true } } },
        orderBy: [{ tanggalMonitoring: 'desc' }, { createdAt: 'desc' }],
      },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  return success(res, 200, 'Detail program berhasil diambil', refreshed);
});

const createProgram = asyncHandler(async (req, res) => {
  const {
    tahun, noSurat, jenisProgram, judulProgram, unitPelaksana,
    pilarPembangunan, kegiatanUtama, subKegiatanUtama, satuanUkur,
    jumlahOutput, pmLakiLaki, pmPerempuan, lembagaPemohon, bulanRealisasi,
  } = req.body;

  const program = await prisma.program.create({
    data: {
      tahun: Number(tahun),
      noSurat: noSurat || null,
      jenisProgram,
      judulProgram,
      unitPelaksana,
      pilarPembangunan,
      kegiatanUtama,
      subKegiatanUtama,
      satuanUkur,
      jumlahOutput: parseOptionalNumber(jumlahOutput),
      pmLakiLaki: parseOptionalNumber(pmLakiLaki),
      pmPerempuan: parseOptionalNumber(pmPerempuan),
      lembagaPemohon,
      bulanRealisasi,
      createdById: req.user.id,
    },
  });

  await ensureDocumentChecklist(program.id);
  await refreshProgramStatus(program.id);

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'CREATE',
      entity: 'Program',
      entityId: program.id,
      detail: `Membuat program baru: ${program.judulProgram}`,
    },
  });

  return success(res, 201, 'Program berhasil ditambahkan', program);
});

const updateProgram = asyncHandler(async (req, res) => {
  const programId = parseProgramId(req.params.id);
  if (!programId) {
    return sendError(res, 400, 'ID program tidak valid');
  }

  const existing = await prisma.program.findUnique({ where: { id: programId } });
  if (!existing) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const allowedFields = [
    'tahun', 'noSurat', 'jenisProgram', 'judulProgram', 'unitPelaksana',
    'pilarPembangunan', 'kegiatanUtama', 'subKegiatanUtama', 'satuanUkur',
    'jumlahOutput', 'pmLakiLaki', 'pmPerempuan', 'lembagaPemohon',
    'bulanRealisasi', 'statusPengajuan',
  ];

  const dataToUpdate = {};
  const numericFields = new Set(['tahun', 'jumlahOutput', 'pmLakiLaki', 'pmPerempuan']);
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      dataToUpdate[field] = numericFields.has(field)
        ? parseOptionalNumber(req.body[field])
        : req.body[field];
    }
  }

  const updated = await prisma.program.update({
    where: { id: programId },
    data: dataToUpdate,
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'UPDATE',
      entity: 'Program',
      entityId: updated.id,
      detail: `Mengubah data program: ${updated.judulProgram}`,
    },
  });

  return success(res, 200, 'Program berhasil diperbarui', updated);
});

const archiveProgram = asyncHandler(async (req, res) => {
  const programId = parseProgramId(req.params.id);
  if (!programId) {
    return sendError(res, 400, 'ID program tidak valid');
  }

  const existing = await prisma.program.findUnique({ where: { id: programId } });
  if (!existing) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const archived = req.body.archived !== false;
  const updated = await prisma.program.update({
    where: { id: programId },
    data: { isArchived: archived },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'UPDATE',
      entity: 'Program',
      entityId: updated.id,
      detail: `${archived ? 'Mengarsipkan' : 'Memulihkan'} program: ${updated.judulProgram}`,
    },
  });

  return success(res, 200, `Program berhasil ${archived ? 'diarsipkan' : 'dipulihkan'}`, updated);
});

const recalculateStatus = asyncHandler(async (req, res) => {
  const programId = parseProgramId(req.params.id);
  if (!programId) {
    return sendError(res, 400, 'ID program tidak valid');
  }

  const existing = await prisma.program.findUnique({ where: { id: programId } });
  if (!existing) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const { statusProgram } = await calculateProgramStatus(programId);

  const updated = await prisma.program.update({
    where: { id: programId },
    data: { statusProgram },
  });

  return success(res, 200, 'Status program berhasil dihitung ulang', updated);
});

module.exports = {
  getPrograms,
  getProgramById,
  createProgram,
  updateProgram,
  archiveProgram,
  recalculateStatus,
};
