const { verifyToken } = require('../utils/jwt');
const { error: sendError } = require('../utils/apiResponse');
const prisma = require('../config/database');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 401, 'Token tidak ditemukan, silakan login terlebih dahulu');
    }

    const token = authHeader.slice(7).trim();
    if (!token) return sendError(res, 401, 'Token tidak valid');

    const decoded = verifyToken(token);

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        passwordChangedAt: true,
      },
    });

    if (!user || !user.isActive) {
      return sendError(res, 401, 'Akun tidak ditemukan atau sudah dinonaktifkan');
    }

    if (user.passwordChangedAt && decoded.iat) {
      const issuedAt = decoded.iat * 1000;
      const changedAt = Math.floor(new Date(user.passwordChangedAt).getTime() / 1000) * 1000;
      if (issuedAt < changedAt) {
        return sendError(res, 401, 'Sesi lama sudah tidak berlaku, silakan login kembali');
      }
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') return sendError(res, 401, 'Sesi login sudah habis, silakan login ulang');
    if (err.name === 'JsonWebTokenError') return sendError(res, 401, 'Token tidak valid');
    return sendError(res, 401, 'Autentikasi gagal');
  }
}

module.exports = authenticate;
