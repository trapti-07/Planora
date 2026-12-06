const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const config = require('./config/env');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const proposalRoutes = require('./routes/proposalRoutes');
const eventRoutes = require('./routes/eventRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

// Security & parsing middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      const normalizedOrigin = origin.trim().replace(/\/+$/, '');
      if (config.allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      if (
        config.nodeEnv !== 'production' &&
        /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(
          normalizedOrigin
        )
      ) {
        return callback(null, true);
      }
      if (/^https:\/\/[a-z0-9-]+\.(onrender\.com|vercel\.app|netlify\.app)$/i.test(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'Planora API',
    environment: config.nodeEnv,
    dbConnected: mongoose.connection.readyState === 1,
    devVerificationEnabled: config.enableDevVerification,
    timestamp: new Date().toISOString(),
  });
});

// This changes made by someone

app.use((req, res, next) => {
  console.log(req.url, req.method);
  next();
})

app.get('/', (req, res) => {
  res.json({
    success: true,
    message:"Server is running now"
  });
});
//hello

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/proposals', proposalRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  connectDB().then(() => {
    app.listen(config.port, () => {
      console.log(`Planora Backend running on http://localhost:${config.port} [${config.nodeEnv}]`);
    });
  });
}

module.exports = app;
