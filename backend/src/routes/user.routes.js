const express = require('express');
const router = express.Router();

const { createUser, getUsers, setUserActive, resetUserPassword } = require('../controllers/user.controller');
const authenticate = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/role.middleware');

router.use(authenticate, requireAdmin);

router.get('/', getUsers);
router.post('/', createUser);
router.put('/:id/status', setUserActive);
router.post('/:id/reset-password', resetUserPassword);

module.exports = router;
