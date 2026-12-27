const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const authenticate = asyncHandler(async (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : null;

  if (!token) {
    throw new AppError('Authentication token is required', 401);
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw new AppError('Authentication token is invalid or expired', 401);
  }

  const result = await pool.query(
    `SELECT users.id, users.full_name, users.email, users.is_active, roles.name AS role
     FROM users
     JOIN roles ON roles.id = users.role_id
     WHERE users.id = $1`,
    [payload.userId]
  );

  const user = result.rows[0];
  if (!user || !user.is_active) {
    throw new AppError('Your account is not active', 401);
  }

  req.user = {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
  };
  next();
});

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission for this action', 403));
    }
    return next();
  };
}

module.exports = { authenticate, authorize };
