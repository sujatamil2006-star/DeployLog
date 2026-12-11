const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const authService = require('./auth.service');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body);
  sendSuccess(res, 201, 'Account registered successfully', result);
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  sendSuccess(res, 200, 'Login successful', result);
});

const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user._id);
  sendSuccess(res, 200, 'Authenticated user profile fetched', { user });
});

const getUsers = asyncHandler(async (req, res) => {
  const { page, limit, search, role } = req.query;
  const result = await authService.listUsers({ page, limit, search, role });
  sendSuccess(res, 200, 'Users fetched successfully', result.items, result.meta);
});

const updateUserRole = asyncHandler(async (req, res) => {
  const updatedUser = await authService.updateUserRole(
    req.params.id,
    req.body.role,
    req.user._id.toString()
  );
  sendSuccess(res, 200, 'User role updated successfully', { user: updatedUser });
});

module.exports = {
  register,
  login,
  getMe,
  getUsers,
  updateUserRole,
};
