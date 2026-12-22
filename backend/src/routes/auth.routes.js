const express = require('express');
const router = express.Router();

const {
  login, getMe, changePassword,
} = require('../controllers/auth.controller');
const authenticate = require('../middleware/auth.middleware');
const { loginRateLimiter } = require('../middleware/rateLimiter');

router.post('/login', loginRateLimiter, login);
router.get('/me', authenticate, getMe);
router.post('/change-password', authenticate, changePassword);

module.exports = router;
