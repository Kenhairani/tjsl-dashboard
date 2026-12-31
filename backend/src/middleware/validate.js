const fs = require('fs');
const path = require('path');
const { validationResult } = require('express-validator');
const { error: sendError } = require('../utils/apiResponse');

const uploadDir = path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');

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

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    cleanupUploadedFiles(req);
    const formatted = errors.array().map((e) => ({
      field: e.path,
      message: e.msg,
    }));
    return sendError(res, 400, 'Data yang dikirim tidak valid', formatted);
  }
  next();
}

module.exports = validate;
