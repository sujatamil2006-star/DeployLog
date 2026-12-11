const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');

/**
 * Limits repeated authentication attempts to reduce brute-force risk.
 */
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

module.exports = { authRateLimiter };
