const { error: sendError } = require('../utils/apiResponse');

function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => String(r).toUpperCase());

  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, 'Silakan login terlebih dahulu');
    }

    const userRole = String(req.user.role || '').toUpperCase();

    if (!normalizedAllowed.includes(userRole)) {
      return sendError(res, 403, 'Anda tidak punya akses untuk aksi ini');
    }

    next();
  };
}

const requireAdmin = requireRole('ADMIN');

module.exports = { requireRole, requireAdmin };
