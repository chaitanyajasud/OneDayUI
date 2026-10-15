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
      Password: user.password,
    },
  });
}
export async function getCurrentUser(options = {}) {
  const result = await apiRequest('/User/profile', options);

  return {
    loginName: result?.loginName ?? result?.LoginName ?? '',
    role: result?.role ?? result?.Role ?? '',
    firstName: result?.firstName ?? result?.FirstName ?? '',
    lastName: result?.lastName ?? result?.LastName ?? '',
    email: result?.email ?? result?.Email ?? '',
  };
}

export async function loginUser(credentials, options = {}) {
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

export async function listUsers(options = {}) {
  const result = await apiRequest(ROUTE, options);
  return Array.isArray(result) ? result : result?.items ?? result?.Items ?? [];
}

export function getUser(id, options = {}) {
  return apiRequest(`${ROUTE}/${encodeURIComponent(id)}`, options);
}
