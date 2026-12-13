import { ApiError, apiRequest, clearAuthToken, requireArrayResponse, saveAuthToken } from './apiClient.js';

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
  if (typeof token !== 'string' || token.length === 0) {
    throw new ApiError('The login response did not include an authentication token.', 502, result);
  }
  saveAuthToken(token);
  return result;
}

export function logoutUser() {
  clearAuthToken();
}

export async function listUsers({
  search = '',
  page = 1,
  pageSize = 25,
  role,
  status,
  ...options
} = {}) {
  const params = new URLSearchParams({ search, page, pageSize });
  if (role !== undefined) params.set('role', role);
  if (status !== undefined) params.set('status', status);
  const result = await apiRequest(`${ROUTE}?${params}`, options);
  const items = requireArrayResponse(result, 'users');
  const total = Number(result?.total ?? result?.Total);
  const currentPage = Number(result?.page ?? result?.Page ?? page);
  const currentPageSize = Number(result?.pageSize ?? result?.PageSize ?? pageSize);
  if (![total, currentPage, currentPageSize].every(Number.isFinite)) {
    throw new ApiError('The server returned invalid user pagination data.', 502, result);
  }
  return {
    items,
    total,
    page: currentPage,
    pageSize: currentPageSize,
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
