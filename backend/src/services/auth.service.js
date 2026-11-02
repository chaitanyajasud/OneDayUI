import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { getBcryptRounds, getJwtExpiresIn, getJwtSecret } from '../config/auth.js';
import { createUser, findUserForLogin } from '../repositories/user.repository.js';
import { resolveUserRole } from '../utils/user-role.js';

function publicUser(user) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    loginName: user.loginName,
    role: user.role,
    status: user.status,
  };
}

function conflictError(message) {
  const error = new Error(message);
  error.statusCode = 409;
  return error;
}

function isUniqueConstraintError(error) {
  return error?.number === 2601 || error?.number === 2627;
}

export async function registerCustomer(input) {
  const derivedLoginName = input.loginName ?? input.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '');
  if (derivedLoginName.length < 3) throw conflictError('Provide a login name with at least 3 valid characters.');
  const role = resolveUserRole('Customer');
  const passwordHash = await bcrypt.hash(input.password, getBcryptRounds());

  try {
    const user = await createUser({ ...input, loginName: derivedLoginName, role: role.value, passwordHash });
    return publicUser(user);
  } catch (error) {
    if (isUniqueConstraintError(error)) throw conflictError('Login name is already in use.');
    throw error;
  }
}

export async function createManagedUser(input) {
  const role = resolveUserRole(input.role ?? 'Customer');
  const passwordHash = await bcrypt.hash(input.password, getBcryptRounds());
  try {
    const user = await createUser({ ...input, role: role.value, passwordHash });
    return publicUser(user);
  } catch (error) {
    if (isUniqueConstraintError(error)) throw conflictError('Login name is already in use.');
    throw error;
  }
}

export async function login(input) {
  const user = await findUserForLogin(input.loginName);
  const passwordMatches = user && user.status === 1
    ? await bcrypt.compare(input.password, user.passwordHash)
    : false;
  if (!passwordMatches) {
    const error = new Error('Invalid login name or password.');
    error.statusCode = 401;
    throw error;
  }

  const role = resolveUserRole(user.role);
  if (input.role !== undefined && resolveUserRole(input.role).value !== role.value) {
    const error = new Error('Invalid login name or password.');
    error.statusCode = 401;
    throw error;
  }

  const token = jwt.sign(
    { role: role.name, roleId: role.value },
    getJwtSecret(),
    { subject: String(user.id), expiresIn: getJwtExpiresIn() },
  );
  return { token, user: publicUser({ ...user, role: role.value }) };
}