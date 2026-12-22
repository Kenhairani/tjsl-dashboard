const { error: sendError } = require('../utils/apiResponse');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, 'Silakan login terlebih dahulu');
    }

    if (!allowedRoles.includes(req.user.role)) {
      return sendError(res, 403, 'Anda tidak punya akses untuk aksi ini');
    }

    next();
  };
}

const requireAdmin = requireRole('ADMIN');

module.exports = { requireRole, requireAdmin };
