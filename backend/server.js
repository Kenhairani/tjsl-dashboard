require('dotenv').config();

const app = require('./src/app');
const prisma = require('./src/config/database');

const PORT = Number(process.env.PORT) || 5000;

function validateEnvironment() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET wajib diisi dan minimal 32 karakter.');
  }
  if (nodeEnv === 'production') {
    const origins = (process.env.CORS_ORIGIN || '').split(',').map((v) => v.trim()).filter(Boolean);
    if (!origins.length) throw new Error('CORS_ORIGIN wajib diisi pada production.');
    if (origins.some((origin) => /localhost|127\.0\.0\.1/i.test(origin))) {
      throw new Error('CORS_ORIGIN production tidak boleh menggunakan localhost/127.0.0.1.');
    }
  }
}

async function startServer() {
  try {
    validateEnvironment();
    await prisma.$connect();
    console.log('Koneksi database berhasil.');

    const server = app.listen(PORT, () => {
      console.log(`Server Dashboard TJSL jalan di http://localhost:${PORT}`);
      console.log(`Mode: ${process.env.NODE_ENV || 'development'}`);
    });

    const shutdown = async (signal) => {
      console.log(`${signal} diterima, menutup server...`);
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    };

    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('Gagal menjalankan server:', err.message);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }
}

startServer();
