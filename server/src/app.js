const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { sendSuccess } = require('./utils/apiResponse');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { sanitizeInput } = require('./middleware/sanitizeInput');
const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/auth/users.routes');
const serviceRoutes = require('./modules/services/services.routes');
const deploymentRoutes = require('./modules/deployments/deployments.routes');
const incidentRoutes = require('./modules/incidents/incidents.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');

const app = express();

// Security and CORS middleware
app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);

// Request body parsers and NoSQL operator sanitization
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false }));
app.use(sanitizeInput);

// HTTP logging outside automated test runs
if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  sendSuccess(res, 200, 'DeployLog API is running', {
    status: 'ok',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/deployments', deploymentRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 404 and centralized error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
