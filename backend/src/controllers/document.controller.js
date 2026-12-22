const fs = require('fs');
const path = require('path');
const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { refreshProgramStatus, ensureDocumentChecklist } = require('../services/programStatus.service');

const uploadDir = path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');

function deletePhysicalFile(filePath) {
  if (!filePath) return;
  const fullPath = path.join(uploadDir, path.basename(filePath));
  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') console.error('Gagal hapus file fisik:', err.message);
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

const ALLOWED_DOCUMENT_CATEGORIES = [
  'SURVEI',
  'PEMBAYARAN',
  'PELAKSANAAN',
  'CEREMONY',
  'MONITORING_TAHUN_INI',
  'PENGUKURAN',
  'MONITORING_TAHUN_BERIKUTNYA',
];

const PUBLICATION_GROUPS = {
  DOKUMENTASI: [
    'DOKUMENTASI SURVEY',
    'DOKUMENTASI PELAKSANAAN',
    'DOKUMENTASI CEREMONY',
    'DOKUMENTASI MONITORING',
    'DOKUMENTASI MONITORING TAHUN BERIKUTNYA',
  ],
  PUBLIKASI: ['PUBLIKASI', 'NARASI'],
  TESTIMONI: ['TESTIMONI'],
};

const ALL_PUBLICATION_DOC_NAMES = [
  ...PUBLICATION_GROUPS.DOKUMENTASI,
  ...PUBLICATION_GROUPS.PUBLIKASI,
  ...PUBLICATION_GROUPS.TESTIMONI,
];

const createDocumentType = asyncHandler(async (req, res) => {
  const programId = Number(req.body.programId);
  const kategori = String(req.body.kategori || '').trim().toUpperCase();
  const namaDokumen = String(req.body.namaDokumen || '').trim();
  const isRequired = req.body.isRequired === undefined
    ? false
    : Boolean(req.body.isRequired);

  if (!Number.isInteger(programId) || programId < 1) {
    return sendError(res, 400, 'Program tujuan item dokumen tidak valid');
  }

  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true },
  });
  if (!program) return sendError(res, 404, 'Program tidak ditemukan');

  if (!ALLOWED_DOCUMENT_CATEGORIES.includes(kategori)) {
    return sendError(res, 400, 'Kategori dokumen tidak valid');
  }

  if (!namaDokumen) {
    return sendError(res, 400, 'Nama item dokumen wajib diisi');
  }

  if (namaDokumen.length > 200) {
    return sendError(res, 400, 'Nama item dokumen maksimal 200 karakter');
  }

  const existing = await prisma.documentType.findFirst({
    where: { programId, kategori, namaDokumen },
  });

  if (existing) {
    return sendError(res, 409, `Item dokumen "${namaDokumen}" sudah ada pada program ini`);
  }

  const lastType = await prisma.documentType.findFirst({
    orderBy: { urutan: 'desc' },
    select: { urutan: true },
  });

  const urutan = (lastType?.urutan || 0) + 1;

  const created = await prisma.$transaction(async (tx) => {
    const documentType = await tx.documentType.create({
      data: {
        kategori,
        namaDokumen,
        urutan,
        isRequired,
        programId,
      },
    });

    await tx.document.create({
      data: {
        programId,
        documentTypeId: documentType.id,
        status: 'BELUM_ADA',
      },
    });

    await tx.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'CREATE',
        entity: 'DocumentType',
        entityId: documentType.id,
        detail: `Menambahkan item dokumen khusus Program #${programId}: "${namaDokumen}" pada kategori ${kategori}`,
      },
    });

    return documentType;
  });

  await refreshProgramStatus(programId);

  return success(res, 201, 'Item dokumen khusus program berhasil ditambahkan', created);
});

const deleteDocumentType = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const programId = Number(req.query.programId);

  if (!Number.isInteger(id) || id < 1) {
    return sendError(res, 400, 'ID item dokumen tidak valid');
  }
  if (!Number.isInteger(programId) || programId < 1) {
    return sendError(res, 400, 'ID program tidak valid');
  }

  const documentType = await prisma.documentType.findFirst({
    where: { id, programId },
    include: { documents: true },
  });

  if (!documentType) {
    return sendError(res, 404, 'Item dokumen khusus program tidak ditemukan');
  }

  const itemName = documentType.namaDokumen;
  const kategori = documentType.kategori;
  const filePaths = documentType.documents
    .map((doc) => doc.filePath)
    .filter(Boolean);

  await prisma.$transaction(async (tx) => {
    await tx.document.deleteMany({ where: { documentTypeId: id, programId } });
    await tx.documentType.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'DELETE',
        entity: 'DocumentType',
        entityId: id,
        detail: `Menghapus item dokumen khusus Program #${programId}: "${itemName}" dari kategori ${kategori}`,
      },
    });
  });

  filePaths.forEach(deletePhysicalFile);
  await refreshProgramStatus(programId);

  return success(res, 200, `Item dokumen "${itemName}" berhasil dihapus dari program ini`, null);
});

const getDocumentFile = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return sendError(res, 400, 'ID dokumen tidak valid');

  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc || doc.status !== 'TERSEDIA' || !doc.filePath) return sendError(res, 404, 'File dokumen tidak ditemukan');

  const filename = path.basename(doc.filePath);
  const fullPath = path.join(uploadDir, filename);
  if (!fs.existsSync(fullPath)) return sendError(res, 404, 'File fisik dokumen tidak ditemukan');

  res.setHeader('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`);
  return res.sendFile(fullPath);
});

const getProgramDocuments = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return sendError(res, 400, 'ID program tidak valid');

  const program = await prisma.program.findUnique({ where: { id } });
  if (!program) return sendError(res, 404, 'Program tidak ditemukan');

  await ensureDocumentChecklist(id);
  const documents = await prisma.document.findMany({
    where: { programId: id },
    include: { documentType: true, uploadedBy: { select: { id: true, name: true } } },
    orderBy: { documentType: { urutan: 'asc' } },
  });

  return success(res, 200, 'Daftar dokumen berhasil diambil', {
    documents,
    ringkasan: {
      totalDokumen: documents.length,
      totalTersedia: documents.filter((d) => d.status === 'TERSEDIA').length,
    },
  });
});

const getPublications = asyncHandler(async (req, res) => {
  const {
    search,
    tahun,
    grup,
    sourceType,
    includeArchived,
    page = 1,
    limit = 12,
  } = req.query;

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 100);

  const normalizedGroup = String(grup || '').trim().toUpperCase();
  const targetDocNames = PUBLICATION_GROUPS[normalizedGroup] || ALL_PUBLICATION_DOC_NAMES;

  const programWhere = {};
  if (includeArchived !== 'true') {
    programWhere.isArchived = false;
  }

  if (tahun) {
    const tahunNum = parseInt(tahun, 10);
    if (!Number.isInteger(tahunNum)) {
      return sendError(res, 400, 'Filter tahun harus berupa angka');
    }
    programWhere.tahun = tahunNum;
  }

  if (search && String(search).trim()) {
    const keyword = String(search).trim();
    programWhere.OR = [
      { judulProgram: { contains: keyword } },
      { lembagaPemohon: { contains: keyword } },
      { unitPelaksana: { contains: keyword } },
      { noSurat: { contains: keyword } },
    ];
  }

  const where = {
    status: 'TERSEDIA',
    documentType: {
      namaDokumen: { in: targetDocNames },
    },
    program: programWhere,
  };

  if (sourceType === 'FILE' || sourceType === 'LINK') {
    where.sourceType = sourceType;
  }

  const baseSummaryWhere = {
    status: 'TERSEDIA',
    documentType: { namaDokumen: { in: ALL_PUBLICATION_DOC_NAMES } },
    program: includeArchived === 'true' ? {} : { isArchived: false },
  };

  const [total, items, allAvailableForSummary, publicationDocTypes] = await Promise.all([
    prisma.document.count({ where }),
    prisma.document.findMany({
      where,
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      orderBy: [{ uploadedAt: 'desc' }, { updatedAt: 'desc' }],
      include: {
        documentType: {
          select: { id: true, kategori: true, namaDokumen: true, urutan: true },
        },
        program: {
          select: {
            id: true,
            tahun: true,
            judulProgram: true,
            jenisProgram: true,
            unitPelaksana: true,
            lembagaPemohon: true,
            isArchived: true,
          },
        },
        uploadedBy: {
          select: { id: true, name: true },
        },
      },
    }),
    prisma.document.findMany({
      where: baseSummaryWhere,
      select: {
        documentType: { select: { namaDokumen: true } },
        program: { select: { tahun: true } },
      },
    }),
    prisma.documentType.findMany({
      where: {
        programId: null,
        namaDokumen: { in: ALL_PUBLICATION_DOC_NAMES },
      },
      orderBy: { urutan: 'asc' },
      select: { id: true, kategori: true, namaDokumen: true, urutan: true },
    }),
  ]);

  const availableYears = [...new Set(allAvailableForSummary.map((d) => d.program.tahun))]
    .sort((a, b) => b - a);

  const ringkasan = {
    totalSemua: allAvailableForSummary.length,
    totalDokumentasi: allAvailableForSummary.filter((d) =>
      PUBLICATION_GROUPS.DOKUMENTASI.includes(d.documentType.namaDokumen)
    ).length,
    totalPublikasi: allAvailableForSummary.filter((d) =>
      PUBLICATION_GROUPS.PUBLIKASI.includes(d.documentType.namaDokumen)
    ).length,
    totalTestimoni: allAvailableForSummary.filter((d) =>
      PUBLICATION_GROUPS.TESTIMONI.includes(d.documentType.namaDokumen)
    ).length,
  };

  return success(
    res,
    200,
    'Daftar publikasi & dokumentasi berhasil diambil',
    {
      items,
      ringkasan,
      availableYears,
      documentTypes: publicationDocTypes,
    },
    {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    }
  );
});

const findDocumentForProgram = async (programId, documentTypeId) => prisma.document.findUnique({
  where: { programId_documentTypeId: { programId, documentTypeId } },
});

const uploadDocumentFile = asyncHandler(async (req, res) => {
  const programId = Number(req.params.id);
  const documentTypeId = Number(req.body.documentTypeId);

  if (!Number.isInteger(programId) || programId < 1) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'ID program tidak valid');
  }
  if (!Number.isInteger(documentTypeId) || documentTypeId < 1) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'documentTypeId tidak valid');
  }
  if (!req.file) return sendError(res, 400, 'File tidak ditemukan, pastikan field "file" terisi');

  const existingDoc = await findDocumentForProgram(programId, documentTypeId);
  if (!existingDoc) {
    deletePhysicalFile(req.file.filename);
    return sendError(res, 404, 'Baris checklist dokumen ini tidak ditemukan untuk program tersebut');
  }

  const oldFilePath = existingDoc.filePath;
  let updated;
  try {
    updated = await prisma.document.update({
      where: { id: existingDoc.id },
      data: {
        status: 'TERSEDIA',
        sourceType: 'FILE',
        filePath: req.file.filename,
        externalUrl: null,
        uploadedAt: new Date(),
        uploadedById: req.user.id,
      },
      include: { documentType: true },
    });
  } catch (err) {
    deletePhysicalFile(req.file.filename);
    throw err;
  }

  if (oldFilePath && oldFilePath !== req.file.filename) deletePhysicalFile(oldFilePath);
  await refreshProgramStatus(programId);
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'UPLOAD',
      entity: 'Document',
      entityId: updated.id,
      detail: `Upload file untuk dokumen "${updated.documentType.namaDokumen}"`,
    },
  });

  return success(res, 200, 'File berhasil diupload', updated);
});

const uploadDocumentLink = asyncHandler(async (req, res) => {
  const programId = Number(req.params.id);
  const documentTypeId = Number(req.body.documentTypeId);
  const externalUrl = String(req.body.externalUrl || '').trim();

  if (!Number.isInteger(programId) || programId < 1) return sendError(res, 400, 'ID program tidak valid');
  if (!Number.isInteger(documentTypeId) || documentTypeId < 1) return sendError(res, 400, 'documentTypeId tidak valid');
  if (!externalUrl) return sendError(res, 400, 'Link tidak boleh kosong');
  if (!validHttpUrl(externalUrl)) return sendError(res, 400, 'Link harus berupa URL http:// atau https://');
  if (externalUrl.length > 2000) return sendError(res, 400, 'Link terlalu panjang');

  const existingDoc = await findDocumentForProgram(programId, documentTypeId);
  if (!existingDoc) return sendError(res, 404, 'Baris checklist dokumen ini tidak ditemukan untuk program tersebut');

  const oldFilePath = existingDoc.filePath;
  const updated = await prisma.document.update({
    where: { id: existingDoc.id },
    data: {
      status: 'TERSEDIA', sourceType: 'LINK', filePath: null,
      externalUrl, uploadedAt: new Date(), uploadedById: req.user.id,
    },
    include: { documentType: true },
  });

  if (oldFilePath) deletePhysicalFile(oldFilePath);
  await refreshProgramStatus(programId);
  await prisma.auditLog.create({
    data: {
      userId: req.user.id, action: 'UPLOAD_LINK', entity: 'Document', entityId: updated.id,
      detail: `Menyimpan link eksternal untuk dokumen "${updated.documentType.namaDokumen}"`,
    },
  });

  return success(res, 200, 'Link berhasil disimpan', updated);
});

const updateDocument = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'ID dokumen tidak valid');
  }

  const externalUrl = String(req.body.externalUrl || '').trim();
  const doc = await prisma.document.findUnique({ where: { id }, include: { documentType: true } });
  if (!doc) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 404, 'Dokumen tidak ditemukan');
  }
  if (!req.file && !externalUrl) return sendError(res, 400, 'Kirim file baru atau externalUrl baru untuk mengganti dokumen');
  if (!req.file && !validHttpUrl(externalUrl)) return sendError(res, 400, 'Link harus berupa URL http:// atau https://');
  if (!req.file && externalUrl.length > 2000) return sendError(res, 400, 'Link terlalu panjang');

  const oldFilePath = doc.filePath;
  const dataToUpdate = {
    status: 'TERSEDIA', uploadedAt: new Date(), uploadedById: req.user.id,
  };
  if (req.file) {
    dataToUpdate.sourceType = 'FILE';
    dataToUpdate.filePath = req.file.filename;
    dataToUpdate.externalUrl = null;
  } else {
    dataToUpdate.sourceType = 'LINK';
    dataToUpdate.externalUrl = externalUrl;
    dataToUpdate.filePath = null;
  }

  let updated;
  try {
    updated = await prisma.document.update({ where: { id }, data: dataToUpdate, include: { documentType: true } });
  } catch (err) {
    if (req.file) deletePhysicalFile(req.file.filename);
    throw err;
  }

  if (oldFilePath && oldFilePath !== updated.filePath) deletePhysicalFile(oldFilePath);
  await refreshProgramStatus(doc.programId);
  await prisma.auditLog.create({
    data: {
      userId: req.user.id, action: 'UPDATE', entity: 'Document', entityId: updated.id,
      detail: `Mengganti dokumen "${updated.documentType.namaDokumen}"`,
    },
  });

  return success(res, 200, 'Dokumen berhasil diganti', updated);
});

const deleteDocument = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return sendError(res, 400, 'ID dokumen tidak valid');

  const doc = await prisma.document.findUnique({ where: { id }, include: { documentType: true } });
  if (!doc) return sendError(res, 404, 'Dokumen tidak ditemukan');

  const oldFilePath = doc.filePath;
  const updated = await prisma.document.update({
    where: { id },
    data: {
      status: 'BELUM_ADA', sourceType: null, filePath: null,
      externalUrl: null, uploadedAt: null, uploadedById: null,
    },
  });

  if (oldFilePath) deletePhysicalFile(oldFilePath);
  await refreshProgramStatus(doc.programId);
  await prisma.auditLog.create({
    data: {
      userId: req.user.id, action: 'DELETE', entity: 'Document', entityId: updated.id,
      detail: `Menghapus dokumen "${doc.documentType.namaDokumen}"`,
    },
  });

  return success(res, 200, 'Dokumen berhasil dihapus, checklist kembali ke status BELUM ADA');
});

module.exports = {
  createDocumentType,
  deleteDocumentType,
  getDocumentFile,
  getProgramDocuments,
  getPublications,
  uploadDocumentFile,
  uploadDocumentLink,
  updateDocument,
  deleteDocument,
};
