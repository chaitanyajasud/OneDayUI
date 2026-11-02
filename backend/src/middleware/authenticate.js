import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/auth.js';
import { findUserById } from '../repositories/user.repository.js';
import { resolveUserRole } from '../utils/user-role.js';

export async function authenticate(request, _response, next) {
  const authorization = request.get('authorization') ?? '';
  const [scheme, token] = authorization.split(' ');
  if (scheme !== 'Bearer' || !token) {
    const error = new Error('Authentication is required.');
    error.statusCode = 401;
    return next(error);
  }

  let claims;
  try {
    claims = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
  } catch {
    const authenticationError = new Error('Authentication is required.');
    authenticationError.statusCode = 401;
    return next(authenticationError);
  }

  const userId = Number(claims.sub);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    const error = new Error('Authentication is required.');
    error.statusCode = 401;
    return next(error);
  }

  try {
    const user = await findUserById(userId);
    if (!user || user.status !== 1) {
      const error = new Error('Authentication is required.');
      error.statusCode = 401;
      return next(error);
    }

    const role = resolveUserRole(user.role);
    request.auth = { userId: user.id, role: role.name, roleId: role.value, user };
    next();
  } catch (error) {
    next(error);
  }
}

export function authorizeRoles(...allowedRoles) {
  return (request, _response, next) => {
    if (!request.auth || !allowedRoles.includes(request.auth.role)) {
      const error = new Error('You are not authorized to perform this operation.');
      error.statusCode = 403;
      return next(error);
    }
    next();
  };
}

export function authorizeSelfOrAdmin(request, _response, next) {
  if (request.auth?.role === 'Admin' || Number(request.params.id) === request.auth?.userId) {
    return next();
  }
  const error = new Error('You are not authorized to access this user.');
  error.statusCode = 403;
  next(error);
}