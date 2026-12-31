const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const uploadDir = process.env.UPLOAD_DIR || 'uploads';
const maxSizeMb = parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 10;

const fullUploadPath = path.resolve(__dirname, '..', '..', uploadDir);
if (!fs.existsSync(fullUploadPath)) {
  fs.mkdirSync(fullUploadPath, { recursive: true });
}

const allowedMimeTypes = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

const keuanganMimeTypes = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, fullUploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = crypto.randomBytes(8).toString('hex');
    const rawExt = path.extname(file.originalname);
    const ext = rawExt.toLowerCase().replace(/[^a-z0-9.]/g, '');
    const safeBaseName = path.basename(file.originalname, rawExt)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${uniqueSuffix}-${safeBaseName}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'fileKeuangan') {
    if (keuanganMimeTypes.includes(file.mimetype)) {
      return cb(null, true);
    }
    const err = new Error('File laporan keuangan hanya mendukung PDF, gambar (JPG/PNG/WEBP), atau Excel.');
    err.statusCode = 400;
    return cb(err);
  }

  if (allowedMimeTypes.includes(file.mimetype)) {
    return cb(null, true);
  }
  const err = new Error('Tipe file tidak didukung. Gunakan PDF, gambar (JPG/PNG/WEBP), Word, atau Excel.');
  err.statusCode = 400;
  return cb(err);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxSizeMb * 1024 * 1024 },
});

module.exports = upload;
