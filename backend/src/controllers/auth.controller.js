const bcrypt = require('bcrypt');
const prisma = require('../config/database');
const { generateToken } = require('../utils/jwt');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

const safeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  mustChangePassword: user.mustChangePassword,
});

const login = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return sendError(res, 400, 'Email dan password wajib diisi');
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    return sendError(res, 401, 'Email atau password salah');
  }

  if (!user.isActive) {
    return sendError(res, 403, 'Akun Anda sudah dinonaktifkan, hubungi admin');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const sisaMenit = Math.ceil((user.lockedUntil - new Date()) / 60000);
    return sendError(res, 423, `Akun sementara terkunci, coba lagi dalam ${sisaMenit} menit`);
  }

  if (user.lockedUntil && user.lockedUntil <= new Date()) {
    await prisma.user.update({
      where: { id: user.id },
      data: { lockedUntil: null, failedLoginAttempts: 0 },
    });
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

  if (!isPasswordValid) {
    const attempts = user.failedLoginAttempts + 1;
    const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : attempts,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCK_DURATION_MS) : null,
      },
    });

    if (shouldLock) {
      return sendError(res, 423, 'Terlalu banyak percobaan gagal, akun dikunci 15 menit');
    }

    return sendError(res, 401, 'Email atau password salah');
  }

  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });
  }

  const token = generateToken(user);

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'LOGIN',
      entity: 'User',
      entityId: user.id,
      detail: 'Login berhasil',
    },
  });

  return success(res, 200, 'Login berhasil', {
    token,
    user: safeUser(user),
  });
});

const getMe = asyncHandler(async (req, res) => {
  return success(res, 200, 'Data user berhasil diambil', req.user);
});

const changePassword = asyncHandler(async (req, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword || !newPassword) {
    return sendError(res, 400, 'Password lama dan password baru wajib diisi');
  }

  if (newPassword.length < 8) {
    return sendError(res, 400, 'Password baru minimal 8 karakter');
  }

  if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return sendError(res, 400, 'Password baru harus kombinasi huruf besar, huruf kecil, dan angka');
  }

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user || !user.isActive) {
    return sendError(res, 401, 'Akun tidak dapat digunakan');
  }

  const isCurrentValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    return sendError(res, 401, 'Password lama tidak sesuai');
  }

  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    return sendError(res, 400, 'Password baru harus berbeda dari password lama');
  }

  const passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  const newHash = await bcrypt.hash(newPassword, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: newHash,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
      passwordChangedAt,
    },
  });

  const token = generateToken({ ...user, passwordChangedAt });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'UPDATE',
      entity: 'User',
      entityId: user.id,
      detail: 'Mengubah password akun',
    },
  });

  return success(res, 200, 'Password berhasil diganti', {
    token,
    user: safeUser({ ...user, mustChangePassword: false }),
  });
});

module.exports = { login, getMe, changePassword };
