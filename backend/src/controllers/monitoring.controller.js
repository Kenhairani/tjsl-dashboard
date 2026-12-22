const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getProgramMonitorings = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const program = await prisma.program.findUnique({ where: { id: Number(id) } });
  if (!program) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const monitorings = await prisma.monitoring.findMany({
    where: { programId: Number(id) },
    include: { petugas: { select: { id: true, name: true } } },
    orderBy: { tanggalMonitoring: 'desc' },
  });

  return success(res, 200, 'Data monitoring berhasil diambil', monitorings);
});

const createMonitoring = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    periode, tanggalMonitoring, petugasId, hasilMonitoring,
    catatan, tindakLanjut, dokumenPendukung,
  } = req.body;

  const program = await prisma.program.findUnique({ where: { id: Number(id) } });
  if (!program) {
    return sendError(res, 404, 'Program tidak ditemukan');
  }

  const monitoring = await prisma.monitoring.create({
    data: {
      programId: Number(id),
      periode,
      tanggalMonitoring: tanggalMonitoring ? new Date(tanggalMonitoring) : null,
      petugasId: petugasId ? Number(petugasId) : req.user.id, 
      hasilMonitoring,
      catatan,
      tindakLanjut,
      dokumenPendukung,
    },
    include: { petugas: { select: { id: true, name: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'CREATE',
      entity: 'Monitoring',
      entityId: monitoring.id,
      detail: `Menambah data monitoring (${periode}) untuk program #${id}`,
    },
  });

  return success(res, 201, 'Data monitoring berhasil ditambahkan', monitoring);
});

const updateMonitoring = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await prisma.monitoring.findUnique({ where: { id: Number(id) } });
  if (!existing) {
    return sendError(res, 404, 'Data monitoring tidak ditemukan');
  }

  const allowedFields = [
    'periode', 'tanggalMonitoring', 'petugasId', 'hasilMonitoring',
    'catatan', 'tindakLanjut', 'dokumenPendukung',
  ];

  const dataToUpdate = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      if (field === 'tanggalMonitoring') {
        dataToUpdate[field] = req.body[field] ? new Date(req.body[field]) : null;
      } else if (field === 'petugasId') {
        dataToUpdate[field] = req.body[field] ? Number(req.body[field]) : null;
      } else {
        dataToUpdate[field] = req.body[field];
      }
    }
  }

  const updated = await prisma.monitoring.update({
    where: { id: Number(id) },
    data: dataToUpdate,
    include: { petugas: { select: { id: true, name: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'UPDATE',
      entity: 'Monitoring',
      entityId: updated.id,
      detail: `Mengubah data monitoring #${updated.id}`,
    },
  });

  return success(res, 200, 'Data monitoring berhasil diperbarui', updated);
});

const deleteMonitoring = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await prisma.monitoring.findUnique({ where: { id: Number(id) } });
  if (!existing) {
    return sendError(res, 404, 'Data monitoring tidak ditemukan');
  }

  await prisma.monitoring.delete({ where: { id: Number(id) } });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'DELETE',
      entity: 'Monitoring',
      entityId: Number(id),
      detail: `Menghapus data monitoring #${id}`,
    },
  });

  return success(res, 200, 'Data monitoring berhasil dihapus');
});

module.exports = {
  getProgramMonitorings, createMonitoring, updateMonitoring, deleteMonitoring,
};
