const bcrypt = require('bcrypt');
const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { generateRandomPassword } = require('../utils/passwordGenerator');

const writeAudit = (userId, action, entityId, detail) => prisma.auditLog.create({
  data: { userId, action, entity: 'User', entityId, detail },
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, role } = req.body;
  if (!name?.trim() || !email?.trim()) return sendError(res, 400, 'Nama dan email wajib diisi');
  if (name.trim().length > 120) return sendError(res, 400, 'Nama maksimal 120 karakter');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return sendError(res, 400, 'Format email tidak valid');
  if (role && !['ADMIN', 'USER'].includes(role)) return sendError(res, 400, 'Role harus ADMIN atau USER');
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) return sendError(res, 409, 'Email sudah terdaftar');

  const temporaryPassword = generateRandomPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, 10);
  const user = await prisma.user.create({
    data: { name: name.trim(), email: normalizedEmail, passwordHash, role: role || 'USER', mustChangePassword: true },
    select: { id: true, name: true, email: true, role: true, isActive: true, mustChangePassword: true, createdAt: true },
  });
  await writeAudit(req.user.id, 'CREATE', user.id, `Membuat akun ${user.email} dengan role ${user.role}`);
  return success(res, 201, 'Akun berhasil dibuat', { user, temporaryPassword });
});

const getUsers = asyncHandler(async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, isActive: true, mustChangePassword: true, createdAt: true, updatedAt: true },
    orderBy: { createdAt: 'desc' },
  });
  return success(res, 200, 'Daftar user berhasil diambil', users);
});

const setUserActive = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return sendError(res, 400, 'ID pengguna tidak valid');
  if (id === req.user.id) return sendError(res, 400, 'Tidak bisa mengubah status akun sendiri');
  if (typeof req.body.isActive !== 'boolean') return sendError(res, 400, 'Status aktif harus berupa boolean');

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) return sendError(res, 404, 'Pengguna tidak ditemukan');

  const { isActive } = req.body;
  if (!isActive && existing.role === 'ADMIN') {
    const activeAdmins = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
    if (activeAdmins <= 1) return sendError(res, 400, 'Minimal harus ada satu akun Admin yang tetap aktif');
  }

  const user = await prisma.user.update({
    where: { id },
    data: { isActive },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });
  await writeAudit(req.user.id, 'UPDATE', id, `${isActive ? 'Mengaktifkan' : 'Menonaktifkan'} akun ${user.email}`);
  return success(res, 200, `Akun berhasil ${isActive ? 'diaktifkan' : 'dinonaktifkan'}`, user);
});

const resetUserPassword = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return sendError(res, 400, 'ID pengguna tidak valid');
  if (id === req.user.id) return sendError(res, 400, 'Gunakan menu ubah password untuk akun sendiri');
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) return sendError(res, 404, 'Pengguna tidak ditemukan');
  const temporaryPassword = generateRandomPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, 10);
  await prisma.user.update({
    where: { id },
    data: {
      passwordHash,
      mustChangePassword: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
    },
  });
  await writeAudit(req.user.id, 'UPDATE', id, `Reset password akun ${existing.email}`);
  return success(res, 200, 'Password sementara berhasil dibuat', { temporaryPassword });
});

module.exports = { createUser, getUsers, setUserActive, resetUserPassword };
