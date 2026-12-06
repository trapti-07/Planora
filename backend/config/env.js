const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env'), override: false });

function normalizeOrigin(url) {
  return (url || '').trim().replace(/\/+$/, '');
}

const rawFrontendUrls = [
  process.env.FRONTEND_URL || 'http://localhost:5173',
  process.env.CORS_ORIGINS || '',
]
  .join(',')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const frontendUrl = rawFrontendUrls[0] || 'http://localhost:5173';

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/planora',
  jwtSecret: process.env.JWT_SECRET || 'planora_fallback_secret_dev_only',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  nodeEnv: process.env.NODE_ENV || 'development',
  enableDevVerification: process.env.ENABLE_DEV_VERIFICATION === 'true',
  frontendUrl,
  allowedOrigins: Array.from(
    new Set([
      ...rawFrontendUrls,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:4173',
      'http://127.0.0.1:4173',
    ])
  ),
  admin: {
    fullName: process.env.ADMIN_FULL_NAME || 'Planora System Admin',
    email: (process.env.ADMIN_EMAIL || 'admin@planora.edu').toLowerCase(),
    password: process.env.ADMIN_PASSWORD || '',
    employeeId: (process.env.ADMIN_EMPLOYEE_ID || 'ADM-0001').toUpperCase(),
    designation: process.env.ADMIN_DESIGNATION || 'System Administrator',
  },
};

module.exports = config;
