import { apiRequest, clearAuthToken, saveAuthToken } from './apiClient.js';

const ROUTE = '/users';

export async function registerUser(user, options = {}) {
  return apiRequest(`${ROUTE}/register`, {
    ...options,
    method: 'POST',
    body: {
      FirstName: user.firstName,
      LastName: user.lastName,
      Email: user.email,
      PhoneNumber: user.phoneNumber,
      LoginName: user.loginName,
      Password: user.password,
    },
  });
}

export function createManagedUser(user, options = {}) {
  return apiRequest(ROUTE, {
    ...options,
    method: 'POST',
    body: {
      FirstName: user.firstName,
      LastName: user.lastName,
      Email: user.email,
      PhoneNumber: user.phoneNumber,
      LoginName: user.loginName,
      Password: user.password,
      Role: user.role,
    },
  });
}
export async function getCurrentUser(options = {}) {
  const result = await apiRequest('/User/profile', options);
  const rawRole = result?.role ?? result?.Role ?? '';
  const roleNames = ['Admin', 'CSR', 'Customer'];
  const role = Number.isInteger(Number(rawRole)) && String(rawRole).trim() !== ''
    ? roleNames[Number(rawRole)] ?? ''
    : rawRole === 'User' ? 'Customer' : rawRole;

  return {
    loginName: result?.loginName ?? result?.LoginName ?? '',
    role,
    firstName: result?.firstName ?? result?.FirstName ?? '',
    lastName: result?.lastName ?? result?.LastName ?? '',
    email: result?.email ?? result?.Email ?? '',
  };
}
//
// User authentication and management functions
export async function loginUser(credentials, options = {})
 {
  const result = await apiRequest('/User/login', {
    ...options,
    method: 'POST',
    body: {
      LoginName: credentials.loginName,
      Password: credentials.password,
      Role: credentials.role,
    },
  });
  const token = result?.token ?? result?.Token ?? result?.jwtToken ?? result?.JwtToken ?? result?.accessToken ?? result?.AccessToken;
  if (token) saveAuthToken(token);
  return result;
}

export function logoutUser() {
  clearAuthToken();
}

export async function listUsers({ search = '', page = 1, pageSize = 25, ...options } = {}) {
  const params = new URLSearchParams({ search, page, pageSize });
  const result = await apiRequest(`${ROUTE}?${params}`, options);
  return {
    items: Array.isArray(result) ? result : result?.items ?? result?.Items ?? [],
    total: Number(result?.total ?? result?.Total ?? 0),
    page: Number(result?.page ?? result?.Page ?? page),
    pageSize: Number(result?.pageSize ?? result?.PageSize ?? pageSize),
  };
}

export function getUser(id, options = {}) {
  return apiRequest(`${ROUTE}/${encodeURIComponent(id)}`, options);
}

export function updateUser(id, user, options = {}) {
  return apiRequest(`${ROUTE}/${encodeURIComponent(id)}`, {
    ...options,
    method: 'PUT',
    body: {
      FirstName: user.firstName,
      LastName: user.lastName,
      Email: user.email,
      PhoneNumber: user.phoneNumber,
      Role: user.role,
    },
  });
}

export function deactivateUser(id, options = {}) {
  return apiRequest(`${ROUTE}/${encodeURIComponent(id)}`, { ...options, method: 'DELETE' });
}
