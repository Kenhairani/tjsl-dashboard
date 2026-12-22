const express = require('express');
const router = express.Router();

const { getStatistics } = require('../controllers/dashboard.controller');
const authenticate = require('../middleware/auth.middleware');

router.get('/statistics', authenticate, getStatistics);

module.exports = router;
