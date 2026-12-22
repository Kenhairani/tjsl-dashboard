const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const { notFoundHandler, globalErrorHandler } = require('./middleware/errorHandler');
const { success } = require('./utils/apiResponse');

const app = express();

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const configuredCorsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    
    if (!origin) return callback(null, true);

    const isConfiguredOrigin = configuredCorsOrigins.includes(origin);
    const isLocalDevelopmentOrigin =
      process.env.NODE_ENV === 'development' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

    if (isConfiguredOrigin || isLocalDevelopmentOrigin) {
      return callback(null, true);
    }

    return callback(new Error('Origin tidak diizinkan oleh CORS'));
  },
  credentials: true,
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

app.get('/api/health', (req, res) => {
  return success(res, 200, 'Server Dashboard TJSL aktif', {
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV,
  });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/programs', require('./routes/program.routes'));
app.use('/api/documents', require('./routes/document.routes'));
app.use('/api/monitorings', require('./routes/monitoring.routes'));
app.use('/api/reports', require('./routes/report.routes'));
app.use('/api/dashboard', require('./routes/dashboard.routes'));
app.use('/api/audit-logs', require('./routes/auditLog.routes'));

app.use(notFoundHandler);
app.use(globalErrorHandler);

module.exports = app;
