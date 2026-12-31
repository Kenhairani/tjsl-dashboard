const express = require('express');
const router = express.Router();

const {
  getMonitoringFile,
  updateMonitoring,
  deleteMonitoring,
} = require('../controllers/monitoring.controller');
const authenticate = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/role.middleware');
const validate = require('../middleware/validate');
const upload = require('../config/multer');
const {
  updateMonitoringValidator,
  idParamValidator,
  monitoringFileValidator,
} = require('../middleware/validators/monitoring.validator');

const monitoringUpload = upload.fields([
  { name: 'fileOutcome', maxCount: 1 },
  { name: 'fileKeuangan', maxCount: 1 },
  { name: 'dokumenPendukungFile', maxCount: 1 },
]);

router.use(authenticate);

router.get('/:id/files/:field', monitoringFileValidator, validate, getMonitoringFile);

router.put(
  '/:id',
  requireAdmin,
  monitoringUpload,
  updateMonitoringValidator,
  validate,
  updateMonitoring,
);

router.delete(
  '/:id',
  requireAdmin,
  idParamValidator,
  validate,
  deleteMonitoring,
);

module.exports = router;
