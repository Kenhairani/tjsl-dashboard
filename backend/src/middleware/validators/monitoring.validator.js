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
  'TAHUN_1_SEM_1',
  'TAHUN_1_SEM_2',
  'TAHUN_2_SEM_1',
  'TAHUN_2_SEM_2',
  'TAHUN_INI',
  'TAHUN_BERIKUTNYA',
];

const createMonitoringValidator = [
  param('id').isInt().withMessage('ID program tidak valid'),
  body('periode')
    .notEmpty().withMessage('Periode monitoring wajib dipilih')
    .isIn(ALLOWED_PERIODES)
    .withMessage('Periode monitoring tidak valid'),
  body('tanggalMonitoring')
    .notEmpty().withMessage('Tanggal monitoring wajib diisi')
    .isISO8601().withMessage('Format tanggal monitoring tidak valid'),
  body('petugasId')
    .optional({ nullable: true })
    .isInt().withMessage('Petugas tidak valid'),
  body('hasilMonitoring')
    .trim()
    .notEmpty().withMessage('Hasil monitoring wajib diisi'),
  body('catatan').optional({ nullable: true }).trim(),
  body('tindakLanjut').optional({ nullable: true }).trim(),
  body('dokumenPendukung').optional({ nullable: true }).trim(),
];

const updateMonitoringValidator = [
  param('id').isInt().withMessage('ID monitoring tidak valid'),
  body('periode')
    .optional()
    .isIn(ALLOWED_PERIODES)
    .withMessage('Periode monitoring tidak valid'),
  body('tanggalMonitoring')
    .optional({ nullable: true })
    .isISO8601().withMessage('Format tanggal monitoring tidak valid'),
  body('petugasId')
    .optional({ nullable: true })
    .isInt().withMessage('Petugas tidak valid'),
  body('hasilMonitoring')
    .optional()
    .trim()
    .notEmpty().withMessage('Hasil monitoring wajib diisi'),
  body('catatan').optional({ nullable: true }).trim(),
  body('tindakLanjut').optional({ nullable: true }).trim(),
  body('dokumenPendukung').optional({ nullable: true }).trim(),
];

const idParamValidator = [
  param('id').isInt().withMessage('ID monitoring tidak valid'),
];

module.exports = {
  ALLOWED_PERIODES,
  createMonitoringValidator,
  updateMonitoringValidator,
  idParamValidator,
};
