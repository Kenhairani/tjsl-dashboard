const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

async function ensureProgramExists(id) {
  const program = await prisma.program.findUnique({ where: { id: Number(id) } });
  return program;
}

const upsertApplicant = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!(await ensureProgramExists(id))) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const {
    namaPemohon, alamat, npwp, telepon, penanggungJawab, nik, jabatanPj,
  } = req.body;

  const data = await prisma.applicant.upsert({
    where: { programId: Number(id) },
    update: {
      namaPemohon, alamat, npwp, telepon, penanggungJawab, nik, jabatanPj,
    },
    create: {
      programId: Number(id),
      namaPemohon, alamat, npwp, telepon, penanggungJawab, nik, jabatanPj,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id, action: 'UPDATE', entity: 'Applicant', entityId: data.id,
      detail: `Menyimpan data pemohon untuk program #${id}`,
    },
  });

  return success(res, 200, 'Data pemohon berhasil disimpan', data);
});

const upsertProposal = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!(await ensureProgramExists(id))) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const {
    nomorProposal, tanggalProposal, asalProposal, tanggalPersetujuan,
    catatanTambahan, catatanTindakLanjut, nominalBantuan,
    nomorPersetujuan, tahunPersetujuan,
  } = req.body;

  const payload = {
    nomorProposal,
    tanggalProposal: tanggalProposal ? new Date(tanggalProposal) : null,
    asalProposal,
    tanggalPersetujuan: tanggalPersetujuan ? new Date(tanggalPersetujuan) : null,
    catatanTambahan,
    catatanTindakLanjut,
    nominalBantuan: nominalBantuan !== undefined && nominalBantuan !== '' ? Number(nominalBantuan) : null,
    nomorPersetujuan,
    tahunPersetujuan: tahunPersetujuan ? Number(tahunPersetujuan) : null,
  };

  const data = await prisma.programProposal.upsert({
    where: { programId: Number(id) },
    update: payload,
    create: { programId: Number(id), ...payload },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id, action: 'UPDATE', entity: 'ProgramProposal', entityId: data.id,
      detail: `Menyimpan data proposal & persetujuan untuk program #${id}`,
    },
  });

  return success(res, 200, 'Data proposal & persetujuan berhasil disimpan', data);
});

const upsertRequest = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!(await ensureProgramExists(id))) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const {
    jumlahUsulanBantuan, uraianPermohonan, jenisProgramDetail,
    disposisiReferensi, jumlahBantuan, termin1,
  } = req.body;

  const payload = {
    jumlahUsulanBantuan: jumlahUsulanBantuan !== undefined && jumlahUsulanBantuan !== '' ? Number(jumlahUsulanBantuan) : null,
    uraianPermohonan,
    jenisProgramDetail,
    disposisiReferensi,
    jumlahBantuan: jumlahBantuan !== undefined && jumlahBantuan !== '' ? Number(jumlahBantuan) : null,
    termin1: termin1 !== undefined && termin1 !== '' ? Number(termin1) : null,
  };

  const data = await prisma.programRequest.upsert({
    where: { programId: Number(id) },
    update: payload,
    create: { programId: Number(id), ...payload },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id, action: 'UPDATE', entity: 'ProgramRequest', entityId: data.id,
      detail: `Menyimpan data permohonan & bantuan untuk program #${id}`,
    },
  });

  return success(res, 200, 'Data permohonan & bantuan berhasil disimpan', data);
});

const upsertEvaluation = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!(await ensureProgramExists(id))) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const {
    programInduk, sasaranSdgs, manfaatBeneficiaries, manfaatPlnTpb,
  } = req.body;

  const payload = {
    programInduk, sasaranSdgs, manfaatBeneficiaries, manfaatPlnTpb,
  };

  const data = await prisma.impactEvaluation.upsert({
    where: { programId: Number(id) },
    update: payload,
    create: { programId: Number(id), ...payload },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id, action: 'UPDATE', entity: 'ImpactEvaluation', entityId: data.id,
      detail: `Menyimpan data evaluasi & dampak untuk program #${id}`,
    },
  });

  return success(res, 200, 'Data evaluasi & dampak berhasil disimpan', data);
});

const upsertSignature = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!(await ensureProgramExists(id))) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const {
    jabatanTtd, namaTtd, kotaTtd, tanggalTtd,
  } = req.body;

  const payload = {
    jabatanTtd,
    namaTtd,
    kotaTtd,
    tanggalTtd: tanggalTtd ? new Date(tanggalTtd) : null,
  };

  const data = await prisma.programSignature.upsert({
    where: { programId: Number(id) },
    update: payload,
    create: { programId: Number(id), ...payload },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id, action: 'UPDATE', entity: 'ProgramSignature', entityId: data.id,
      detail: `Menyimpan data tanda tangan untuk program #${id}`,
    },
  });

  return success(res, 200, 'Data tanda tangan berhasil disimpan', data);
});

module.exports = {
  upsertApplicant, upsertProposal, upsertRequest, upsertEvaluation, upsertSignature,
};
