import { deactivateUser, findUserById, listUsers, updateUser } from '../repositories/user.repository.js';
import { createManagedUser, login, registerCustomer } from '../services/auth.service.js';
import { resolveUserRole } from '../utils/user-role.js';

function success(response, data, message, status = 200) {
  response.status(status).json({ success: true, message, data });
}

function notFound() {
  const error = new Error('User not found.');
  error.statusCode = 404;
  return error;
}

function isUniqueConstraintError(error) {
  return error?.number === 2601 || error?.number === 2627;
}

export async function register(request, response, next) {
  try {
    const user = await registerCustomer(request.validated.body);
    success(response, user, 'Customer account created successfully.', 201);
  } catch (error) {
    next(error);
  }
}

export async function loginUser(request, response, next) {
  try {
    success(response, await login(request.validated.body), 'Login successful.');
  } catch (error) {
    next(error);
  }
}

export function getProfile(request, response) {
  success(response, request.auth.user, 'Profile retrieved successfully.');
}

export async function getUsers(request, response, next) {
  try {
    const { search, page, pageSize } = request.validated.query;
    const result = await listUsers({ search, offset: (page - 1) * pageSize, pageSize });
    success(response, { ...result, page, pageSize }, 'Users retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getUser(request, response, next) {
  try {
    const user = await findUserById(request.validated.params.id);
    if (!user) throw notFound();
    success(response, user, 'User retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function createUser(request, response, next) {
  try {
    const user = await createManagedUser(request.validated.body);
    success(response, user, 'User created successfully.', 201);
  } catch (error) {
    next(error);
  }
}

export async function updateUserById(request, response, next) {
  try {
    const id = request.validated.params.id;
    const updates = { ...request.validated.body };
    if (updates.role !== undefined) updates.role = resolveUserRole(updates.role).value;
    const user = await updateUser(id, updates);
    if (!user) throw notFound();
    success(response, user, 'User updated successfully.');
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      error.statusCode = 409;
      error.message = 'User update conflicts with an existing unique value.';
    }
    next(error);
  }
}

export async function deactivateUserById(request, response, next) {
  try {
    const id = request.validated.params.id;
    if (id === request.auth.userId) {
      const error = new Error('You cannot deactivate your own account.');
      error.statusCode = 400;
      throw error;
    }
    if (!(await deactivateUser(id))) throw notFound();
    success(response, { id, status: 0 }, 'User deactivated successfully.');
  } catch (error) {
    next(error);
  }
}

