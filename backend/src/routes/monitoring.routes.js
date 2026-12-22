const express = require('express');
const router = express.Router();

const { updateMonitoring, deleteMonitoring } = require('../controllers/monitoring.controller');
const authenticate = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/role.middleware');
const validate = require('../middleware/validate');
const { updateMonitoringValidator, idParamValidator } = require('../middleware/validators/monitoring.validator');

router.use(authenticate, requireAdmin);

router.put('/:id', updateMonitoringValidator, validate, updateMonitoring);
router.delete('/:id', idParamValidator, validate, deleteMonitoring);

module.exports = router;
