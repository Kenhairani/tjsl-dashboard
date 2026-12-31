const prisma = require('../config/database');

async function ensureDocumentChecklist(programId) {

  const documentTypes = await prisma.documentType.findMany({
    where: {
      OR: [
        { programId: null },
        { programId },
      ],
    },
    select: { id: true },
    orderBy: { urutan: 'asc' },
  });

  if (documentTypes.length === 0) return;

  const existing = await prisma.document.findMany({
    where: { programId },
    select: { documentTypeId: true },
  });
  const existingIds = new Set(existing.map((item) => item.documentTypeId));
  const missing = documentTypes
    .filter((item) => !existingIds.has(item.id))
    .map((item) => ({
      programId,
      documentTypeId: item.id,
      status: 'BELUM_ADA',
    }));

  if (missing.length > 0) {
    try {
      await prisma.document.createMany({ data: missing });
    } catch (err) {
      if (err.code !== 'P2002') throw err;
    }
  }
}

const KATEGORI_LABEL = {
  SURVEI: 'SURVEI',
  PEMBAYARAN: 'PEMBAYARAN',
  PELAKSANAAN: 'PELAKSANAAN',
  CEREMONY: 'CEREMONY',
  MONITORING_TAHUN_INI: 'MONITORING TAHUN INI',
  PENGUKURAN: 'PENGUKURAN',
  MONITORING_TAHUN_BERIKUTNYA: 'MONITORING TAHUN BERIKUTNYA',
};

async function calculateStatusPengajuan(programId) {
  const lastUploaded = await prisma.document.findFirst({
    where: { programId, status: 'TERSEDIA' },
    orderBy: [{ uploadedAt: 'desc' }, { updatedAt: 'desc' }],
    include: { documentType: true },
  });

  if (!lastUploaded) {
    return 'BELUM ADA PROGRES';
  }

  return KATEGORI_LABEL[lastUploaded.documentType.kategori] || 'BELUM ADA PROGRES';
}

async function calculateProgramStatus(programId) {
  await ensureDocumentChecklist(programId);
  const totalDokumen = await prisma.documentType.count({
    where: {
      OR: [
        { programId: null },
        { programId },
      ],
    },
  });

  if (totalDokumen === 0) {
    return { statusProgram: 'BELUM LENGKAP', totalRequired: 0, totalTersedia: 0 };
  }

  const totalTersedia = await prisma.document.count({
    where: {
      programId,
      status: 'TERSEDIA',
    },
  });

  const statusProgram = totalTersedia >= totalDokumen
    ? 'LENGKAP'
    : `BELUM LENGKAP (${totalTersedia}/${totalDokumen} dok)`;

  return { statusProgram, totalRequired: totalDokumen, totalTersedia };
}

async function refreshProgramStatus(programId) {
  const [{ statusProgram }, statusPengajuan] = await Promise.all([
    calculateProgramStatus(programId),
    calculateStatusPengajuan(programId),
  ]);

  return prisma.program.update({
    where: { id: programId },
    data: { statusProgram, statusPengajuan },
  });
}

module.exports = { calculateProgramStatus, calculateStatusPengajuan, refreshProgramStatus, ensureDocumentChecklist };
