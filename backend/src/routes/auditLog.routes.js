const express = require('express');
const router = express.Router();

const { getAuditLogs } = require('../controllers/auditLog.controller');
const authenticate = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/role.middleware');

router.get('/', authenticate, requireAdmin, getAuditLogs);

module.exports = router;
