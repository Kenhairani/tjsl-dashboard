const { error: sendError } = require('../utils/apiResponse');

function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles
    .flat()
    .map((r) => String(r).toUpperCase());

  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 401, 'Silakan login terlebih dahulu');
    }

    const userRole = String(req.user.role || '').toUpperCase();

    if (!normalizedAllowed.includes(userRole)) {
      console.log('403 ROLE DEBUG:', {
        method: req.method,
        url: req.originalUrl,
        userRole,
        normalizedAllowed,
      });
      return sendError(res, 403, 'Anda tidak punya akses untuk aksi ini');
    }

    next();
  };
}

const requireAdmin = requireRole('ADMIN');

module.exports = { requireRole, requireAdmin };
