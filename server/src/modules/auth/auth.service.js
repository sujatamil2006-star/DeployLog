const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { User } = require('./user.model');

const SALT_ROUNDS = 12;

/**
 * Strips sensitive fields before sending a user object to clients.
 */
function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function signAccessToken(user) {
  if (!env.jwtSecret) {
    throw new ApiError(500, 'JWT secret is not configured.');
  }

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn || '1d' }
  );
}

/**
 * Registers a new user with ENGINEER role by default.
 */
async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: 'ENGINEER',
  });

  const token = signAccessToken(user);

  return {
    user: sanitizeUser(user),
    token,
  };
}

/**
 * Authenticates a user by email and password and issues a JWT.
 */
async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'This account has been deactivated.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signAccessToken(user);

  return {
    user: sanitizeUser(user),
    token,
  };
}

/**
 * Retrieves the currently authenticated user profile.
 */
async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  return sanitizeUser(user);
}

/**
 * Lists users with optional search, role filter, and pagination (Admin only).
 */
async function listUsers({ page = 1, limit = 20, search = '', role = '' } = {}) {
  const parsedPage = Math.max(1, Number(page) || 1);
  const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const query = {};

  if (role) {
    query.role = role;
  }

  if (search && search.trim()) {
    const safeRegex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: safeRegex }, { email: safeRegex }];
  }

  const [users, total] = await Promise.all([
    User.find(query)
      .sort({ createdAt: -1 })
      .skip((parsedPage - 1) * parsedLimit)
      .limit(parsedLimit),
    User.countDocuments(query),
  ]);

  return {
    items: users.map(sanitizeUser),
    meta: {
      page: parsedPage,
      limit: parsedLimit,
      total,
      totalPages: Math.ceil(total / parsedLimit) || 1,
    },
  };
}

/**
 * Updates a user's RBAC role (Admin only).
 */
async function updateUserRole(targetUserId, role, actingAdminId) {
  if (targetUserId === actingAdminId && role !== 'ADMIN') {
    throw new ApiError(400, 'Administrators cannot demote their own active role.');
  }

  const user = await User.findByIdAndUpdate(
    targetUserId,
    { role },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  return sanitizeUser(user);
}

module.exports = {
  sanitizeUser,
  signAccessToken,
  registerUser,
  loginUser,
  getCurrentUser,
  listUsers,
  updateUserRole,
};
