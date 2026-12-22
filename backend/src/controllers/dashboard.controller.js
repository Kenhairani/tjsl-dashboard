const prisma = require('../config/database');
const { success } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getStatistics = asyncHandler(async (req, res) => {
  const { tahun } = req.query;
  const where = { isArchived: false };
  if (tahun) where.tahun = parseInt(tahun, 10);

  const [totalProgram, allPrograms] = await Promise.all([
    prisma.program.count({ where }),
    prisma.program.findMany({
      where,
      select: {
        id: true,
        judulProgram: true,
        unitPelaksana: true,
        statusProgram: true,
        statusPengajuan: true,
        pmLakiLaki: true,
        pmPerempuan: true,
        documents: { select: { status: true } },
      },
    }),
  ]);

  const programLengkap = allPrograms.filter((p) => p.statusProgram === 'LENGKAP').length;
  const programBelumLengkap = totalProgram - programLengkap;

  const needsAttention = allPrograms
    .map((p) => {
      const total = p.documents.length;
      const available = p.documents.filter((doc) => doc.status === 'TERSEDIA').length;
      return { id: p.id, label: p.judulProgram || 'Program tanpa judul', unit: p.unitPelaksana || '-', statusPengajuan: p.statusPengajuan || 'BELUM ADA PROGRES', missing: Math.max(total - available, 0), progress: total ? Math.round((available / total) * 100) : 0 };
    })
    .filter((p) => p.progress < 100)
    .sort((a, b) => a.progress - b.progress)
    .slice(0, 6);

  const progressPrograms = allPrograms
    .map((p) => {
      const total = p.documents.length;
      const available = p.documents.filter((doc) => doc.status === 'TERSEDIA').length;
      const progress = total > 0 ? Math.round((available / total) * 100) : 0;
      return {
        id: p.id,
        label: p.judulProgram || 'Program tanpa judul',
        unit: p.unitPelaksana || '-',
        progress,
      };
    })
    .sort((a, b) => b.progress - a.progress)
    .slice(0, 6);

  const totalPenerimaManfaat = allPrograms.reduce(
    (sum, p) => sum + (p.pmLakiLaki || 0) + (p.pmPerempuan || 0),
    0,
  );

  const proposalAgg = await prisma.programProposal.aggregate({
    where: { program: { isArchived: false, ...(tahun ? { tahun: parseInt(tahun, 10) } : {}) } },
    _sum: { nominalBantuan: true },
  });

  const [byJenisRaw, byUnitRaw] = await Promise.all([
    prisma.program.groupBy({
      by: ['jenisProgram'],
      where,
      _count: { _all: true },
    }),
    prisma.program.groupBy({
      by: ['unitPelaksana'],
      where,
      _count: { _all: true },
    }),
  ]);

  const byJenis = byJenisRaw
    .map((item) => ({ label: item.jenisProgram || 'Tidak diketahui', total: item._count._all }))
    .sort((a, b) => b.total - a.total);

  const byUnit = byUnitRaw
    .filter((item) => item.unitPelaksana) 
    .map((item) => ({ label: item.unitPelaksana, total: item._count._all }))
    .sort((a, b) => b.total - a.total);

  const byTahunRaw = await prisma.program.groupBy({
    by: ['tahun'],
    where: { isArchived: false },
    _count: { _all: true },
  });

  const byTahun = byTahunRaw
    .map((item) => ({ label: String(item.tahun), total: item._count._all }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const programsWithProposal = await prisma.program.findMany({
    where,
    select: {
      jenisProgram: true,
      proposal: { select: { nominalBantuan: true } },
    },
  });

  const anggaranPerJenisMap = {};
  programsWithProposal.forEach((p) => {
    const key = p.jenisProgram || 'Tidak diketahui';
    const nominal = p.proposal?.nominalBantuan || 0;
    anggaranPerJenisMap[key] = (anggaranPerJenisMap[key] || 0) + nominal;
  });

  const anggaranPerJenis = Object.entries(anggaranPerJenisMap)
    .map(([label, total]) => ({ label, total }))
    .filter((item) => item.total > 0) 
    .sort((a, b) => b.total - a.total);

  return success(res, 200, 'Statistik dashboard berhasil diambil', {
    totalProgram,
    programLengkap,
    programBelumLengkap,
    totalAnggaran: proposalAgg._sum.nominalBantuan || 0,
    totalPenerimaManfaat,
    byJenis,
    byUnit,
    byTahun,
    anggaranPerJenis,
    progressPrograms,
    needsAttention,
  });
});

module.exports = { getStatistics };
