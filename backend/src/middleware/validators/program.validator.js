const { body, param, query } = require('express-validator');

const createProgramValidator = [
  body('tahun')
    .notEmpty().withMessage('Tahun wajib diisi')
    .isInt({ min: 2000, max: 2100 }).withMessage('Tahun harus berupa angka yang valid'),
  body('jenisProgram')
    .trim().notEmpty().withMessage('Jenis program wajib diisi'),
  body('judulProgram')
    .trim().notEmpty().withMessage('Judul program wajib diisi')
    .isLength({ max: 500 }).withMessage('Judul program terlalu panjang, maksimal 500 karakter'),
  body('noSurat').optional({ nullable: true }).trim(),
  body('unitPelaksana').optional({ nullable: true }).trim(),
  body('pilarPembangunan').optional({ nullable: true }).trim(),
  body('pmLakiLaki').optional({ nullable: true }).isInt({ min: 0 }).withMessage('PM Laki-laki harus angka positif'),
  body('pmPerempuan').optional({ nullable: true }).isInt({ min: 0 }).withMessage('PM Perempuan harus angka positif'),
];

const updateProgramValidator = [
  param('id').isInt().withMessage('ID program tidak valid'),
  body('tahun').optional().isInt({ min: 2000, max: 2100 }).withMessage('Tahun harus berupa angka yang valid'),
  body('judulProgram').optional().trim().notEmpty().withMessage('Judul program tidak boleh kosong'),
  body('pmLakiLaki').optional({ nullable: true }).isInt({ min: 0 }),
  body('pmPerempuan').optional({ nullable: true }).isInt({ min: 0 }),
];

const idParamValidator = [
  param('id').isInt().withMessage('ID program tidak valid'),
];

const listQueryValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page harus angka positif'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit harus antara 1-100'),
  query('tahun').optional().isInt().withMessage('Filter tahun harus angka'),
];

module.exports = {
  createProgramValidator,
  updateProgramValidator,
  idParamValidator,
  listQueryValidator,
};
