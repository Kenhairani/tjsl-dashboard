const express = require('express');
const router = express.Router();

const { getProgramsReport, exportExcel } = require('../controllers/report.controller');
const authenticate = require('../middleware/auth.middleware');

router.get('/programs', authenticate, getProgramsReport);
router.get('/export/excel', authenticate, exportExcel);

module.exports = router;
