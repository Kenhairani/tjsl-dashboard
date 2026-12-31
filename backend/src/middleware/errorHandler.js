const fs = require('fs');
const path = require('path');
const { error: sendError } = require('../utils/apiResponse');

const uploadDir = path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');
const maxSizeMb = parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 10;

function deleteFileSafe(file) {
  if (!file || !file.filename) return;
  const fullPath = path.join(uploadDir, path.basename(file.filename));
  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Gagal hapus file fisik:', err.message);
    }
  });
}

function cleanupUploadedFiles(req) {
  if (!req) return;

  if (req.file) {
    deleteFileSafe(req.file);
  }

  if (Array.isArray(req.files)) {
    req.files.forEach(deleteFileSafe);
  } else if (req.files && typeof req.files === 'object') {
    Object.values(req.files).forEach((files) => {
      if (Array.isArray(files)) {
        files.forEach(deleteFileSafe);
      }
    });
  }
}

function formatMulterMessage(err) {
  switch (err.code) {
    case 'LIMIT_FILE_SIZE':
      return `Ukuran file terlalu besar. Maksimal ${maxSizeMb} MB per file.`;
    case 'LIMIT_FILE_COUNT':
      return 'Jumlah file yang diunggah melebihi batas yang diizinkan.';
    case 'LIMIT_UNEXPECTED_FILE':
      return err.field
        ? `Field upload "${err.field}" tidak valid atau jumlah file melebihi batas.`
        : 'Field file tidak valid atau jumlah file melebihi batas.';
    case 'LIMIT_FIELD_VALUE':
      return 'Nilai input form terlalu panjang.';
    default:
      return `Upload gagal: ${err.message}`;
  }
}

function notFoundHandler(req, res) {
  return sendError(res, 404, `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`);
}

function globalErrorHandler(err, req, res, next) {
  console.error(`[ERROR] ${req.method} ${req.originalUrl} -`, err.message);

  // Bersihkan file baru yang sempat tersimpan jika request berakhir error
  cleanupUploadedFiles(req);

  if (res.headersSent) {
    return next(err);
  }

  if (typeof err.code === 'string' && err.code.startsWith('P')) {
    return sendError(res, 400, 'Data tidak valid atau melanggar aturan database', {
      code: err.code,
      detail: err.meta || err.message,
    });
  }

  if (err.name === 'MulterError') {
    return sendError(res, 400, formatMulterMessage(err));
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode === 500
    ? 'Terjadi kesalahan pada server'
    : err.message;

  return sendError(res, statusCode, message);
}

module.exports = { notFoundHandler, globalErrorHandler };
