const { body, param } = require('express-validator');

const createMonitoringValidator = [
  param('id').isInt().withMessage('ID program tidak valid'),
  body('periode')
    .notEmpty().withMessage('Periode wajib diisi')
    .isIn(['TAHUN_INI', 'TAHUN_BERIKUTNYA']).withMessage('Periode harus TAHUN_INI atau TAHUN_BERIKUTNYA'),
  body('tanggalMonitoring').optional({ nullable: true }).isISO8601().withMessage('Format tanggal tidak valid'),
  body('petugasId').optional({ nullable: true }).isInt().withMessage('Petugas tidak valid'),
  body('hasilMonitoring').optional({ nullable: true }).trim(),
  body('catatan').optional({ nullable: true }).trim(),
  body('tindakLanjut').optional({ nullable: true }).trim(),
  body('dokumenPendukung').optional({ nullable: true }).trim(),
];

const updateMonitoringValidator = [
  param('id').isInt().withMessage('ID monitoring tidak valid'),
  body('periode').optional().isIn(['TAHUN_INI', 'TAHUN_BERIKUTNYA']).withMessage('Periode harus TAHUN_INI atau TAHUN_BERIKUTNYA'),
  body('tanggalMonitoring').optional({ nullable: true }).isISO8601().withMessage('Format tanggal tidak valid'),
  body('petugasId').optional({ nullable: true }).isInt().withMessage('Petugas tidak valid'),
];

const idParamValidator = [
  param('id').isInt().withMessage('ID monitoring tidak valid'),
];

module.exports = { createMonitoringValidator, updateMonitoringValidator, idParamValidator };
