const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { calculateProgramStatus, ensureDocumentChecklist, refreshProgramStatus } = require('../services/programStatus.service');

const getPrograms = asyncHandler(async (req, res) => {
  const {
    search, tahun, jenis, status, unit, page = 1, limit = 10,
  } = req.query;

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);

  const where = { isArchived: req.query.includeArchived === 'true' ? undefined : false };

  if (search) {
    where.OR = [
      { judulProgram: { contains: search } },
      { noSurat: { contains: search } },
      { lembagaPemohon: { contains: search } },
    ];
  }

  if (tahun) where.tahun = parseInt(tahun, 10);
  if (jenis) where.jenisProgram = jenis;
  if (unit) where.unitPelaksana = unit;

  if (status === 'LENGKAP') {
    where.statusProgram = 'LENGKAP';
  } else if (status === 'BELUM_LENGKAP') {
    where.statusProgram = { contains: 'BELUM LENGKAP' };
  }

  if (req.query.statusPengajuan) where.statusPengajuan = req.query.statusPengajuan;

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
    totalPages: Math.ceil(total / limitNum),
  });
});

const getProgramById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const program = await prisma.program.findUnique({
    where: { id: Number(id) },
    include: {
      applicant: true,
      proposal: true,
      request: true,
      impactEvaluation: true,
      signature: true,
      documents: { include: { documentType: true }, orderBy: { documentType: { urutan: 'asc' } } },
      monitorings: {
        include: { petugas: { select: { id: true, name: true } } },
        orderBy: { tanggalMonitoring: 'desc' },
      },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  if (!program) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  await ensureDocumentChecklist(Number(id));

  await refreshProgramStatus(Number(id));

  const refreshed = await prisma.program.findUnique({
    where: { id: Number(id) },
    include: {
      applicant: true, proposal: true, request: true, impactEvaluation: true, signature: true,
      documents: { include: { documentType: true }, orderBy: { documentType: { urutan: 'asc' } } },
      monitorings: { include: { petugas: { select: { id: true, name: true } } }, orderBy: { tanggalMonitoring: 'desc' } },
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
      jumlahOutput: jumlahOutput ? Number(jumlahOutput) : null,
      pmLakiLaki: pmLakiLaki ? Number(pmLakiLaki) : null,
      pmPerempuan: pmPerempuan ? Number(pmPerempuan) : null,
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
  const { id } = req.params;

  const existing = await prisma.program.findUnique({ where: { id: Number(id) } });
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
        ? (req.body[field] === '' || req.body[field] === null ? null : Number(req.body[field]))
        : req.body[field];
    }
  }

  const updated = await prisma.program.update({
    where: { id: Number(id) },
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
  const { id } = req.params;
  if (!Number.isInteger(Number(id)) || Number(id) < 1) return sendError(res, 400, 'ID program tidak valid');
  const existing = await prisma.program.findUnique({ where: { id: Number(id) } });
  if (!existing) return sendError(res, 404, 'Program tidak ditemukan');
  const archived = req.body.archived !== false;
  const updated = await prisma.program.update({ where: { id: Number(id) }, data: { isArchived: archived } });
  await prisma.auditLog.create({ data: { userId: req.user.id, action: 'UPDATE', entity: 'Program', entityId: updated.id, detail: `${archived ? 'Mengarsipkan' : 'Memulihkan'} program: ${updated.judulProgram}` } });
  return success(res, 200, `Program berhasil ${archived ? 'diarsipkan' : 'dipulihkan'}`, updated);
});

const recalculateStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await prisma.program.findUnique({ where: { id: Number(id) } });
  if (!existing) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const { statusProgram } = await calculateProgramStatus(Number(id));

  const updated = await prisma.program.update({
    where: { id: Number(id) },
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
