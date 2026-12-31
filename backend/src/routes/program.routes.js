const express = require('express');
const router = express.Router();

const {
  getPrograms, getProgramById, createProgram,
  updateProgram, archiveProgram, recalculateStatus,
} = require('../controllers/program.controller');

const {
  getProgramDocuments, uploadDocumentFile, uploadDocumentLink,
} = require('../controllers/document.controller');

const { getProgramMonitorings, createMonitoring } = require('../controllers/monitoring.controller');
const { createMonitoringValidator } = require('../middleware/validators/monitoring.validator');
const {
  upsertApplicant, upsertProposal, upsertRequest, upsertEvaluation, upsertSignature,
} = require('../controllers/programDetail.controller');

const authenticate = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/role.middleware');
const validate = require('../middleware/validate');
const upload = require('../config/multer');
const {
  createProgramValidator, updateProgramValidator, idParamValidator, listQueryValidator,
} = require('../middleware/validators/program.validator');

const monitoringUpload = upload.fields([
  { name: 'fileOutcome', maxCount: 1 },
  { name: 'fileKeuangan', maxCount: 1 },
  { name: 'dokumenPendukungFile', maxCount: 1 },
]);

router.use(authenticate);

router.get('/', listQueryValidator, validate, getPrograms);
router.get('/:id', idParamValidator, validate, getProgramById);
router.get('/:id/documents', idParamValidator, validate, getProgramDocuments);
router.get('/:id/monitorings', idParamValidator, validate, getProgramMonitorings);

router.post('/', requireAdmin, createProgramValidator, validate, createProgram);
router.put('/:id', requireAdmin, updateProgramValidator, validate, updateProgram);
router.put('/:id/archive', requireAdmin, idParamValidator, validate, archiveProgram);
router.put('/:id/recalculate-status', requireAdmin, idParamValidator, validate, recalculateStatus);

router.post(
  '/:id/documents/upload',
  requireAdmin,
  idParamValidator,
  validate,
  upload.single('file'),
  uploadDocumentFile,
);
router.post(
  '/:id/documents/link',
  requireAdmin,
  idParamValidator,
  validate,
  uploadDocumentLink,
);

router.post(
  '/:id/monitorings',
  requireAdmin,
  idParamValidator,
  validate,
  monitoringUpload,
  createMonitoringValidator,
  validate,
  createMonitoring,
);

router.put('/:id/applicant', requireAdmin, idParamValidator, validate, upsertApplicant);
router.put('/:id/proposal', requireAdmin, idParamValidator, validate, upsertProposal);
router.put('/:id/request', requireAdmin, idParamValidator, validate, upsertRequest);
router.put('/:id/evaluation', requireAdmin, idParamValidator, validate, upsertEvaluation);
router.put('/:id/signature', requireAdmin, idParamValidator, validate, upsertSignature);

module.exports = router;
