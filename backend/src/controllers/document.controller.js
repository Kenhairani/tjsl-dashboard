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

async function deleteFileIfUnreferenced(filePath) {
  if (!filePath) return;
  const [docCount, itemCount] = await Promise.all([
    prisma.document.count({ where: { filePath } }),
    prisma.documentItem.count({ where: { filePath } }),
  ]);
  if (docCount === 0 && itemCount === 0) {
    deletePhysicalFile(filePath);
  }
}

function validHttpUrl(value) {
  try {
    const url = new URL(String(value).trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function normalizeOptionalJudul(value) {
  if (value === undefined) return undefined;
  const trimmed = String(value ?? '').trim();
  return trimmed || null;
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

const DOCUMENT_WITH_ITEMS_INCLUDE = {
  documentType: true,
  uploadedBy: { select: { id: true, name: true } },
  items: {
    include: { uploadedBy: { select: { id: true, name: true } } },
    orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
  },
};

let legacySyncPromise = null;

async function syncLegacyDocumentItems(whereClause = {}) {
  while (legacySyncPromise) {
    await legacySyncPromise;
  }

  legacySyncPromise = (async () => {
    const legacyDocs = await prisma.document.findMany({
      where: {
        ...whereClause,
        status: 'TERSEDIA',
        items: { none: {} },
        OR: [
          { filePath: { not: null } },
          { externalUrl: { not: null } },
        ],
      },
      select: {
        id: true,
        sourceType: true,
        filePath: true,
        externalUrl: true,
        uploadedAt: true,
        uploadedById: true,
      },
    });

    if (legacyDocs.length === 0) return;

    await prisma.$transaction(async (tx) => {
      for (const doc of legacyDocs) {
        const cleanFilePath = doc.filePath && String(doc.filePath).trim() ? doc.filePath : null;
        const cleanExternalUrl = doc.externalUrl && String(doc.externalUrl).trim() ? doc.externalUrl : null;
        const resolvedSource = cleanFilePath ? 'FILE' : (cleanExternalUrl ? 'LINK' : null);
        if (!resolvedSource) continue;

        const existingCount = await tx.documentItem.count({
          where: { documentId: doc.id },
        });
        if (existingCount === 0) {
          await tx.documentItem.create({
            data: {
              documentId: doc.id,
              judul: null,
              sourceType: resolvedSource,
              filePath: resolvedSource === 'FILE' ? cleanFilePath : null,
              externalUrl: resolvedSource === 'LINK' ? cleanExternalUrl : null,
              uploadedAt: doc.uploadedAt || new Date(),
              uploadedById: doc.uploadedById,
            },
          });
        }
      }
    });
  })();

  try {
    await legacySyncPromise;
  } finally {
    legacySyncPromise = null;
  }
}

async function migrateSingleLegacyDocTx(tx, doc) {
  if (!doc || doc.status !== 'TERSEDIA') return;
  const cleanFilePath = doc.filePath && String(doc.filePath).trim() ? doc.filePath : null;
  const cleanExternalUrl = doc.externalUrl && String(doc.externalUrl).trim() ? doc.externalUrl : null;
  const resolvedSource = cleanFilePath ? 'FILE' : (cleanExternalUrl ? 'LINK' : null);
  if (!resolvedSource) return;

  const existingCount = await tx.documentItem.count({ where: { documentId: doc.id } });
  if (existingCount === 0) {
    await tx.documentItem.create({
      data: {
        documentId: doc.id,
        judul: null,
        sourceType: resolvedSource,
        filePath: resolvedSource === 'FILE' ? cleanFilePath : null,
        externalUrl: resolvedSource === 'LINK' ? cleanExternalUrl : null,
        uploadedAt: doc.uploadedAt || new Date(),
        uploadedById: doc.uploadedById,
      },
    });
  }
}

async function syncParentDocumentFromItems(tx, documentId) {
  const latestItem = await tx.documentItem.findFirst({
    where: { documentId },
    orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
  });

  if (latestItem) {
    return tx.document.update({
      where: { id: documentId },
      data: {
        status: 'TERSEDIA',
        sourceType: latestItem.sourceType,
        filePath: latestItem.filePath,
        externalUrl: latestItem.externalUrl,
        uploadedAt: latestItem.uploadedAt,
        uploadedById: latestItem.uploadedById,
      },
      include: DOCUMENT_WITH_ITEMS_INCLUDE,
    });
  }

  return tx.document.update({
    where: { id: documentId },
    data: {
      status: 'BELUM_ADA',
      sourceType: null,
      filePath: null,
      externalUrl: null,
      uploadedAt: null,
      uploadedById: null,
    },
    include: DOCUMENT_WITH_ITEMS_INCLUDE,
  });
}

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
    include: { documents: { include: { items: true } } },
  });

  if (!documentType) {
    return sendError(res, 404, 'Item dokumen khusus program tidak ditemukan');
  }

  const itemName = documentType.namaDokumen;
  const kategori = documentType.kategori;
  const filePaths = [...new Set(
    documentType.documents.flatMap((doc) => [
      doc.filePath,
      ...doc.items.map((item) => item.filePath),
    ]).filter(Boolean),
  )];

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

  await Promise.all(filePaths.map(deleteFileIfUnreferenced));
  await refreshProgramStatus(programId);

  return success(res, 200, `Item dokumen "${itemName}" berhasil dihapus dari program ini`, null);
});

const getDocumentFile = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return sendError(res, 400, 'ID dokumen tidak valid');

  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc || doc.status !== 'TERSEDIA' || !doc.filePath) {
    return sendError(res, 404, 'File dokumen tidak ditemukan');
  }

  const filename = path.basename(doc.filePath);
  const fullPath = path.join(uploadDir, filename);
  if (!fs.existsSync(fullPath)) return sendError(res, 404, 'File fisik dokumen tidak ditemukan');

  res.setHeader('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`);
  return res.sendFile(fullPath);
});

const getDocumentItemFile = asyncHandler(async (req, res) => {
  const itemId = Number(req.params.itemId);
  if (!Number.isInteger(itemId) || itemId < 1) {
    return sendError(res, 400, 'ID item dokumen tidak valid');
  }

  const item = await prisma.documentItem.findUnique({ where: { id: itemId } });
  if (!item || item.sourceType !== 'FILE' || !item.filePath) {
    return sendError(res, 404, 'File item dokumen tidak ditemukan');
  }

  const filename = path.basename(item.filePath);
  const fullPath = path.join(uploadDir, filename);
  if (!fs.existsSync(fullPath)) {
    return sendError(res, 404, 'File fisik item dokumen tidak ditemukan');
  }

  res.setHeader('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`);
  return res.sendFile(fullPath);
});

const getProgramDocuments = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return sendError(res, 400, 'ID program tidak valid');

  const program = await prisma.program.findUnique({ where: { id } });
  if (!program) return sendError(res, 404, 'Program tidak ditemukan');

  await ensureDocumentChecklist(id);
  await syncLegacyDocumentItems({
    programId: id,
    documentType: { namaDokumen: { in: ALL_PUBLICATION_DOC_NAMES } },
  });

  const documents = await prisma.document.findMany({
    where: { programId: id },
    include: DOCUMENT_WITH_ITEMS_INCLUDE,
    orderBy: { documentType: { urutan: 'asc' } },
  });

  return success(res, 200, 'Daftar dokumen berhasil diambil', {
    documents,
    ringkasan: {
      totalDokumen: documents.length,
      totalTersedia: documents.filter((d) => d.status === 'TERSEDIA').length,
      totalItems: documents.reduce((sum, d) => sum + (d.items?.length || 0), 0),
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

  await syncLegacyDocumentItems({
    documentType: { namaDokumen: { in: ALL_PUBLICATION_DOC_NAMES } },
  });

  const andConditions = [
    {
      document: {
        status: 'TERSEDIA',
        documentType: {
          namaDokumen: { in: targetDocNames },
        },
        program: programWhere,
      },
    },
  ];

  if (sourceType === 'FILE' || sourceType === 'LINK') {
    andConditions.push({ sourceType });
  }

  if (search && String(search).trim()) {
    const keyword = String(search).trim();
    andConditions.push({
      OR: [
        { judul: { contains: keyword } },
        {
          document: {
            program: {
              OR: [
                { judulProgram: { contains: keyword } },
                { lembagaPemohon: { contains: keyword } },
                { unitPelaksana: { contains: keyword } },
                { noSurat: { contains: keyword } },
              ],
            },
          },
        },
      ],
    });
  }

  const where = { AND: andConditions };

  const baseSummaryWhere = {
    document: {
      status: 'TERSEDIA',
      documentType: { namaDokumen: { in: ALL_PUBLICATION_DOC_NAMES } },
      program: includeArchived === 'true' ? {} : { isArchived: false },
    },
  };

  const [total, rawItems, allAvailableForSummary, publicationDocTypes] = await Promise.all([
    prisma.documentItem.count({ where }),
    prisma.documentItem.findMany({
      where,
      skip: (pageNum - 1) * limitNum,
      take: limitNum,
      orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
      include: {
        uploadedBy: { select: { id: true, name: true } },
        document: {
          select: {
            id: true,
            status: true,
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
          },
        },
      },
    }),
    prisma.documentItem.findMany({
      where: baseSummaryWhere,
      select: {
        document: {
          select: {
            documentType: { select: { namaDokumen: true } },
            program: { select: { tahun: true } },
          },
        },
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

  const items = rawItems.map((item) => ({
    id: item.id,
    itemId: item.id,
    documentId: item.document.id,
    judul: item.judul,
    status: item.document.status,
    sourceType: item.sourceType,
    filePath: item.filePath,
    externalUrl: item.externalUrl,
    uploadedAt: item.uploadedAt,
    uploadedById: item.uploadedById,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    documentTypeId: item.document.documentType.id,
    documentType: item.document.documentType,
    programId: item.document.program.id,
    program: item.document.program,
    uploadedBy: item.uploadedBy,
  }));

  const availableYears = [...new Set(
    allAvailableForSummary.map((entry) => entry.document.program.tahun),
  )].sort((a, b) => b - a);

  const ringkasan = {
    totalSemua: allAvailableForSummary.length,
    totalDokumentasi: allAvailableForSummary.filter((entry) =>
      PUBLICATION_GROUPS.DOKUMENTASI.includes(entry.document.documentType.namaDokumen),
    ).length,
    totalPublikasi: allAvailableForSummary.filter((entry) =>
      PUBLICATION_GROUPS.PUBLIKASI.includes(entry.document.documentType.namaDokumen),
    ).length,
    totalTestimoni: allAvailableForSummary.filter((entry) =>
      PUBLICATION_GROUPS.TESTIMONI.includes(entry.document.documentType.namaDokumen),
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
    },
  );
});

const addDocumentItem = asyncHandler(async (req, res) => {
  const documentId = Number(req.params.id);
  if (!Number.isInteger(documentId) || documentId < 1) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'ID dokumen tidak valid');
  }

  const judul = normalizeOptionalJudul(req.body.judul) ?? null;
  if (judul && judul.length > 200) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'Judul/keterangan item maksimal 200 karakter');
  }

  const requestedType = String(req.body.sourceType || '').trim().toUpperCase();
  const externalUrl = String(req.body.externalUrl || '').trim();

  if (requestedType && requestedType !== 'FILE' && requestedType !== 'LINK') {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'Tipe sumber dokumen harus FILE atau LINK');
  }

  let resolvedType = requestedType;
  let unusedFile = null;

  if (!resolvedType) {
    resolvedType = req.file ? 'FILE' : (externalUrl ? 'LINK' : '');
  }

  if (!resolvedType) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'Lampirkan file atau masukkan link eksternal');
  }

  if (resolvedType === 'FILE' && !req.file) {
    return sendError(res, 400, 'File tidak ditemukan, pastikan field "file" terisi');
  }

  if (resolvedType === 'LINK') {
    if (req.file) unusedFile = req.file.filename;
    if (!externalUrl) {
      if (unusedFile) deletePhysicalFile(unusedFile);
      return sendError(res, 400, 'Link tidak boleh kosong');
    }
    if (!validHttpUrl(externalUrl)) {
      if (unusedFile) deletePhysicalFile(unusedFile);
      return sendError(res, 400, 'Link harus berupa URL http:// atau https://');
    }
    if (externalUrl.length > 2000) {
      if (unusedFile) deletePhysicalFile(unusedFile);
      return sendError(res, 400, 'Link terlalu panjang');
    }
  }

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: { documentType: true },
  });

  if (!doc) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 404, 'Baris dokumen tidak ditemukan');
  }

  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
      await migrateSingleLegacyDocTx(tx, doc);

      const createdItem = await tx.documentItem.create({
        data: {
          documentId,
          judul,
          sourceType: resolvedType,
          filePath: resolvedType === 'FILE' ? req.file.filename : null,
          externalUrl: resolvedType === 'LINK' ? externalUrl : null,
          uploadedAt: new Date(),
          uploadedById: req.user.id,
        },
        include: { uploadedBy: { select: { id: true, name: true } } },
      });

      const syncedDocument = await syncParentDocumentFromItems(tx, documentId);

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'CREATE',
          entity: 'DocumentItem',
          entityId: createdItem.id,
          detail: `Menambah item ${resolvedType}${judul ? ` "${judul}"` : ''} pada dokumen "${doc.documentType.namaDokumen}" (Program #${doc.programId})`,
        },
      });

      return { item: createdItem, document: syncedDocument };
    });
  } catch (err) {
    if (req.file) deletePhysicalFile(req.file.filename);
    throw err;
  }

  if (unusedFile) deletePhysicalFile(unusedFile);
  await refreshProgramStatus(doc.programId);

  return success(res, 201, 'Item dokumen berhasil ditambahkan', result);
});

const updateDocumentItem = asyncHandler(async (req, res) => {
  const itemId = Number(req.params.itemId);
  if (!Number.isInteger(itemId) || itemId < 1) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'ID item dokumen tidak valid');
  }

  const existing = await prisma.documentItem.findUnique({
    where: { id: itemId },
    include: { document: { include: { documentType: true } } },
  });

  if (!existing) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 404, 'Item dokumen tidak ditemukan');
  }

  const hasJudul = req.body.judul !== undefined;
  const judul = hasJudul ? normalizeOptionalJudul(req.body.judul) : undefined;
  if (judul && judul.length > 200) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'Judul/keterangan item maksimal 200 karakter');
  }

  const requestedType = req.body.sourceType !== undefined
    ? String(req.body.sourceType || '').trim().toUpperCase()
    : '';
  if (requestedType && requestedType !== 'FILE' && requestedType !== 'LINK') {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 400, 'Tipe sumber dokumen harus FILE atau LINK');
  }

  const hasExternalUrl = req.body.externalUrl !== undefined;
  const externalUrl = hasExternalUrl ? String(req.body.externalUrl ?? '').trim() : '';

  const dataToUpdate = {};
  if (hasJudul) dataToUpdate.judul = judul;

  let oldFilePath = null;
  let unusedFile = null;

  const wantsLinkUpdate = requestedType === 'LINK'
    || (!requestedType && !req.file && hasExternalUrl && (externalUrl || existing.sourceType === 'LINK'));

  if (wantsLinkUpdate) {
    if (req.file) unusedFile = req.file.filename;
    if (!externalUrl) {
      if (unusedFile) deletePhysicalFile(unusedFile);
      return sendError(res, 400, 'Link tidak boleh kosong');
    }
    if (!validHttpUrl(externalUrl)) {
      if (unusedFile) deletePhysicalFile(unusedFile);
      return sendError(res, 400, 'Link harus berupa URL http:// atau https://');
    }
    if (externalUrl.length > 2000) {
      if (unusedFile) deletePhysicalFile(unusedFile);
      return sendError(res, 400, 'Link terlalu panjang');
    }

    dataToUpdate.sourceType = 'LINK';
    dataToUpdate.externalUrl = externalUrl;
    dataToUpdate.filePath = null;
    dataToUpdate.uploadedAt = new Date();
    dataToUpdate.uploadedById = req.user.id;
    if (existing.filePath) oldFilePath = existing.filePath;
  } else if (req.file) {
    dataToUpdate.sourceType = 'FILE';
    dataToUpdate.filePath = req.file.filename;
    dataToUpdate.externalUrl = null;
    dataToUpdate.uploadedAt = new Date();
    dataToUpdate.uploadedById = req.user.id;
    if (existing.filePath && existing.filePath !== req.file.filename) {
      oldFilePath = existing.filePath;
    }
  } else if (requestedType === 'FILE' && existing.sourceType !== 'FILE') {
    return sendError(res, 400, 'Upload file baru untuk mengubah sumber item ke File');
  } else if (!hasJudul) {
    return sendError(res, 400, 'Kirim judul, file baru, atau link baru untuk memperbarui item dokumen');
  }

  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
      const updatedItem = await tx.documentItem.update({
        where: { id: itemId },
        data: dataToUpdate,
        include: { uploadedBy: { select: { id: true, name: true } } },
      });

      const syncedDocument = await syncParentDocumentFromItems(tx, existing.documentId);

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          action: 'UPDATE',
          entity: 'DocumentItem',
          entityId: updatedItem.id,
          detail: `Memperbarui item #${updatedItem.id}${updatedItem.judul ? ` "${updatedItem.judul}"` : ''} pada dokumen "${existing.document.documentType.namaDokumen}"`,
        },
      });

      return { item: updatedItem, document: syncedDocument };
    });
  } catch (err) {
    if (req.file) deletePhysicalFile(req.file.filename);
    throw err;
  }

  if (oldFilePath) await deleteFileIfUnreferenced(oldFilePath);
  if (unusedFile) deletePhysicalFile(unusedFile);
  await refreshProgramStatus(existing.document.programId);

  return success(res, 200, 'Item dokumen berhasil diperbarui', result);
});

const deleteDocumentItem = asyncHandler(async (req, res) => {
  const itemId = Number(req.params.itemId);
  if (!Number.isInteger(itemId) || itemId < 1) {
    return sendError(res, 400, 'ID item dokumen tidak valid');
  }

  const existing = await prisma.documentItem.findUnique({
    where: { id: itemId },
    include: { document: { include: { documentType: true } } },
  });

  if (!existing) {
    return sendError(res, 404, 'Item dokumen tidak ditemukan');
  }

  const syncedDocument = await prisma.$transaction(async (tx) => {
    await tx.documentItem.delete({ where: { id: itemId } });
    const updatedDoc = await syncParentDocumentFromItems(tx, existing.documentId);

    await tx.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'DELETE',
        entity: 'DocumentItem',
        entityId: itemId,
        detail: `Menghapus item #${itemId}${existing.judul ? ` "${existing.judul}"` : ''} dari dokumen "${existing.document.documentType.namaDokumen}" (Program #${existing.document.programId})`,
      },
    });

    return updatedDoc;
  });

  if (existing.filePath) {
    await deleteFileIfUnreferenced(existing.filePath);
  }
  await refreshProgramStatus(existing.document.programId);

  return success(res, 200, 'Item dokumen berhasil dihapus', {
    document: syncedDocument,
    remainingCount: syncedDocument.items.length,
  });
});

const findDocumentForProgram = async (programId, documentTypeId) => prisma.document.findUnique({
  where: { programId_documentTypeId: { programId, documentTypeId } },
  include: { _count: { select: { items: true } } },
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
  if (existingDoc._count.items > 0) {
    deletePhysicalFile(req.file.filename);
    return sendError(res, 409, 'Dokumen ini menggunakan mode multi-dokumen. Gunakan fitur tambah item dokumen.');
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
      include: DOCUMENT_WITH_ITEMS_INCLUDE,
    });
  } catch (err) {
    deletePhysicalFile(req.file.filename);
    throw err;
  }

  if (oldFilePath && oldFilePath !== req.file.filename) {
    await deleteFileIfUnreferenced(oldFilePath);
  }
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
  if (existingDoc._count.items > 0) {
    return sendError(res, 409, 'Dokumen ini menggunakan mode multi-dokumen. Gunakan fitur tambah item dokumen.');
  }

  const oldFilePath = existingDoc.filePath;
  const updated = await prisma.document.update({
    where: { id: existingDoc.id },
    data: {
      status: 'TERSEDIA',
      sourceType: 'LINK',
      filePath: null,
      externalUrl,
      uploadedAt: new Date(),
      uploadedById: req.user.id,
    },
    include: DOCUMENT_WITH_ITEMS_INCLUDE,
  });

  if (oldFilePath) await deleteFileIfUnreferenced(oldFilePath);
  await refreshProgramStatus(programId);
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'UPLOAD_LINK',
      entity: 'Document',
      entityId: updated.id,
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
  const doc = await prisma.document.findUnique({
    where: { id },
    include: { documentType: true, _count: { select: { items: true } } },
  });
  if (!doc) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 404, 'Dokumen tidak ditemukan');
  }
  if (doc._count.items > 0) {
    if (req.file) deletePhysicalFile(req.file.filename);
    return sendError(res, 409, 'Dokumen ini menggunakan mode multi-dokumen. Ubah item melalui daftar item dokumen.');
  }
  if (!req.file && !externalUrl) return sendError(res, 400, 'Kirim file baru atau externalUrl baru untuk mengganti dokumen');
  if (!req.file && !validHttpUrl(externalUrl)) return sendError(res, 400, 'Link harus berupa URL http:// atau https://');
  if (!req.file && externalUrl.length > 2000) return sendError(res, 400, 'Link terlalu panjang');

  const oldFilePath = doc.filePath;
  const dataToUpdate = {
    status: 'TERSEDIA',
    uploadedAt: new Date(),
    uploadedById: req.user.id,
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
    updated = await prisma.document.update({
      where: { id },
      data: dataToUpdate,
      include: DOCUMENT_WITH_ITEMS_INCLUDE,
    });
  } catch (err) {
    if (req.file) deletePhysicalFile(req.file.filename);
    throw err;
  }

  if (oldFilePath && oldFilePath !== updated.filePath) {
    await deleteFileIfUnreferenced(oldFilePath);
  }
  await refreshProgramStatus(doc.programId);
  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: 'UPDATE',
      entity: 'Document',
      entityId: updated.id,
      detail: `Mengganti dokumen "${updated.documentType.namaDokumen}"`,
    },
  });

  return success(res, 200, 'Dokumen berhasil diganti', updated);
});

const deleteDocument = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return sendError(res, 400, 'ID dokumen tidak valid');

  const doc = await prisma.document.findUnique({
    where: { id },
    include: { documentType: true, items: true },
  });
  if (!doc) return sendError(res, 404, 'Dokumen tidak ditemukan');

  const filePaths = [...new Set([
    doc.filePath,
    ...doc.items.map((item) => item.filePath),
  ].filter(Boolean))];

  await prisma.$transaction(async (tx) => {
    await tx.documentItem.deleteMany({ where: { documentId: id } });
    await tx.document.update({
      where: { id },
      data: {
        status: 'BELUM_ADA',
        sourceType: null,
        filePath: null,
        externalUrl: null,
        uploadedAt: null,
        uploadedById: null,
      },
    });
    await tx.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'DELETE',
        entity: 'Document',
        entityId: doc.id,
        detail: `Menghapus dokumen "${doc.documentType.namaDokumen}" beserta seluruh itemnya`,
      },
    });
  });

  await Promise.all(filePaths.map(deleteFileIfUnreferenced));
  await refreshProgramStatus(doc.programId);

  return success(res, 200, 'Dokumen berhasil dihapus, checklist kembali ke status BELUM ADA');
});

module.exports = {
  createDocumentType,
  deleteDocumentType,
  getDocumentFile,
  getDocumentItemFile,
  getProgramDocuments,
  getPublications,
  addDocumentItem,
  updateDocumentItem,
  deleteDocumentItem,
  uploadDocumentFile,
  uploadDocumentLink,
  updateDocument,
  deleteDocument,
};
