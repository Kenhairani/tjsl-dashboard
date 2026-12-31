const { body, param } = require('express-validator');

const ALLOWED_PERIODES = [
  'TAHUN_1_TW_1',
  'TAHUN_1_TW_2',
  'TAHUN_1_TW_3',
  'TAHUN_1_TW_4',
  'TAHUN_2_TW_1',
  'TAHUN_2_TW_2',
  'TAHUN_2_TW_3',
  'TAHUN_2_TW_4',
  'TAHUN_3_TW_1',
  'TAHUN_3_TW_2',
  'TAHUN_3_TW_3',
  'TAHUN_3_TW_4',
  'TAHUN_4_TW_1',
  'TAHUN_4_TW_2',
  'TAHUN_4_TW_3',
  'TAHUN_4_TW_4',
  'TAHUN_5_TW_1',
  'TAHUN_5_TW_2',
  'TAHUN_5_TW_3',
  'TAHUN_5_TW_4',
];

const ALLOWED_FILE_FIELDS = ['outcome', 'keuangan', 'pendukung'];

const REMOVE_FLAG_VALUES = [true, false, 1, 0, 'true', 'false', '1', '0', ''];

function isValidHttpUrl(value) {
  try {
    const url = new URL(String(value).trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

function validateOptionalOmset(value) {
  const raw = String(value ?? '').trim();
  if (raw === '') return true;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('Omset harus berupa angka valid dan tidak boleh negatif');
  }
  return true;
}

function validateOptionalPendukungType(value) {
  const raw = String(value ?? '').trim().toUpperCase();
  if (raw === '') return true;
  if (raw !== 'FILE' && raw !== 'LINK') {
    throw new Error('Tipe dokumen pendukung harus FILE atau LINK');
  }
  return true;
}

function validateOptionalPendukungUrl(value, { req }) {
  const raw = String(value ?? '').trim();
  if (raw === '') return true;
  const type = String(req.body.dokumenPendukungType || '').trim().toUpperCase();
  if (type === 'FILE') return true;
  if (raw.length > 2000) {
    throw new Error('Link dokumen pendukung maksimal 2000 karakter');
  }
  if (!isValidHttpUrl(raw)) {
    throw new Error('Link dokumen pendukung harus berupa URL http:// atau https://');
  }
  return true;
}

function validateRemoveFlag(fieldName) {
  return (value) => {
    if (!REMOVE_FLAG_VALUES.includes(value)) {
      throw new Error(`Nilai ${fieldName} tidak valid`);
    }
    return true;
  };
}

const createMonitoringValidator = [
  param('id').isInt({ min: 1 }).withMessage('ID program tidak valid'),
  body('periode')
    .trim()
    .toUpperCase()
    .notEmpty().withMessage('Periode monitoring wajib dipilih')
    .isIn(ALLOWED_PERIODES)
    .withMessage('Periode monitoring tidak valid (harus Tahun ke-1 s.d. ke-5, Triwulan 1–4)'),
  body('tanggalMonitoring')
    .notEmpty().withMessage('Tanggal monitoring wajib diisi')
    .isISO8601().withMessage('Format tanggal monitoring tidak valid'),
  body('statusKeberlanjutan')
    .trim()
    .notEmpty().withMessage('Status keberlanjutan wajib diisi')
    .isLength({ max: 200 }).withMessage('Status keberlanjutan maksimal 200 karakter'),
  body('output')
    .trim()
    .notEmpty().withMessage('Output program wajib diisi'),
  body('outcome')
    .trim()
    .notEmpty().withMessage('Outcome program wajib diisi'),
  body('omset')
    .optional({ nullable: true })
    .custom(validateOptionalOmset),
  body('catatanKeuangan').optional({ nullable: true }).trim(),
  body('kendala').optional({ nullable: true }).trim(),
  body('tindakLanjut').optional({ nullable: true }).trim(),
  body('dokumenPendukungType')
    .optional({ nullable: true })
    .custom(validateOptionalPendukungType),
  body('dokumenPendukung')
    .optional({ nullable: true })
    .custom(validateOptionalPendukungUrl),
];

const updateMonitoringValidator = [
  param('id').isInt({ min: 1 }).withMessage('ID monitoring tidak valid'),
  body('periode')
    .optional()
    .trim()
    .toUpperCase()
    .isIn(ALLOWED_PERIODES)
    .withMessage('Periode monitoring tidak valid (harus Tahun ke-1 s.d. ke-5, Triwulan 1–4)'),
  body('tanggalMonitoring')
    .optional()
    .notEmpty().withMessage('Tanggal monitoring wajib diisi')
    .isISO8601().withMessage('Format tanggal monitoring tidak valid'),
  body('statusKeberlanjutan')
    .optional()
    .trim()
    .notEmpty().withMessage('Status keberlanjutan wajib diisi')
    .isLength({ max: 200 }).withMessage('Status keberlanjutan maksimal 200 karakter'),
  body('output')
    .optional()
    .trim()
    .notEmpty().withMessage('Output program wajib diisi'),
  body('outcome')
    .optional()
    .trim()
    .notEmpty().withMessage('Outcome program wajib diisi'),
  body('omset')
    .optional({ nullable: true })
    .custom(validateOptionalOmset),
  body('catatanKeuangan').optional({ nullable: true }).trim(),
  body('kendala').optional({ nullable: true }).trim(),
  body('tindakLanjut').optional({ nullable: true }).trim(),
  body('dokumenPendukungType')
    .optional({ nullable: true })
    .custom(validateOptionalPendukungType),
  body('dokumenPendukung')
    .optional({ nullable: true })
    .custom(validateOptionalPendukungUrl),
  body('removeFileOutcome')
    .optional({ nullable: true })
    .custom(validateRemoveFlag('removeFileOutcome')),
  body('removeFileKeuangan')
    .optional({ nullable: true })
    .custom(validateRemoveFlag('removeFileKeuangan')),
  body('removeDokumenPendukung')
    .optional({ nullable: true })
    .custom(validateRemoveFlag('removeDokumenPendukung')),
];

const idParamValidator = [
  param('id').isInt({ min: 1 }).withMessage('ID monitoring tidak valid'),
];

const monitoringFileValidator = [
  param('id').isInt({ min: 1 }).withMessage('ID monitoring tidak valid'),
  param('field')
    .trim()
    .toLowerCase()
    .isIn(ALLOWED_FILE_FIELDS)
    .withMessage('Jenis lampiran monitoring tidak valid'),
];

module.exports = {
  ALLOWED_PERIODES,
  ALLOWED_FILE_FIELDS,
  createMonitoringValidator,
  updateMonitoringValidator,
  idParamValidator,
  monitoringFileValidator,
};
