const roles = new Map([
  ['admin', { name: 'Admin', value: 0 }],
  ['csr', { name: 'CSR', value: 1 }],
  ['customer', { name: 'Customer', value: 2 }],
  ['user', { name: 'Customer', value: 2 }],
]);

export function resolveUserRole(value) {
  if (typeof value === 'number' && Number.isInteger(value)) {
    const role = [...roles.values()].find((candidate) => candidate.value === value);
    if (role) return role;
  }

  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (/^\d+$/.test(normalized)) return resolveUserRole(Number(normalized));
    const role = roles.get(normalized);
    if (role) return role;
  }

  const error = new Error('Role is invalid.');
  error.statusCode = 400;
  throw error;
}