import { z } from 'zod';

const phoneNumber = z.union([
  z.string().trim().max(32).regex(/^[+\d().\-\s]*$/, 'Phone number is invalid.'),
  z.literal(''),
]).optional();

const personFields = {
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(256),
  phoneNumber,
};

const loginName = z.string().trim().min(3).max(100).regex(/^[a-zA-Z0-9._-]+$/);
const password = z.string().min(8).max(72)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 bytes.');
const role = z.union([
  z.enum(['Admin', 'CSR', 'Customer', 'User', '0', '1', '2']),
  z.number().int().min(0).max(2),
]);

export const registerUserSchema = z.object({
  ...personFields,
  loginName: loginName.optional(),
  password,
}).strict();

export const createUserSchema = z.object({
  ...personFields,
  loginName,
  password,
  role: role.optional(),
}).strict();

export const loginSchema = z.object({
  loginName: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(72)
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 bytes.'),
  role: role.optional(),
}).strict();

export const updateUserSchema = z.object({
  firstName: personFields.firstName.optional(),
  lastName: personFields.lastName.optional(),
  email: personFields.email.optional(),
  phoneNumber,
  role: role.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required.');

export const userIdSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const userListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  role: z.enum(['Admin', 'CSR', 'Customer', 'User']).optional(),
  status: z.coerce.number().int().min(0).max(1).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});