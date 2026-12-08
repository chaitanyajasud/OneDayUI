import { z } from 'zod';

const id = z.coerce.number().int().positive();
const price = z.coerce.number().finite().min(0).max(9999999999999999.99);

export const productSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(8000).optional().default(''),
  price,
  categoryId: id,
  inventory: z.coerce.number().int().min(0).max(2147483647),
}).strict();

export const productUpdateSchema = productSchema.partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required.');

export const productListQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  categoryId: id.optional(),
  categoryName: z.string().trim().min(1).max(150).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(4000).optional().default(''),
}).strict();

export const categoryUpdateSchema = categorySchema.partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required.');

export const inventoryUpdateSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(2147483647).optional(),
  delta: z.coerce.number().int().min(-2147483647).max(2147483647).optional(),
}).strict().refine((value) => (value.quantity === undefined) !== (value.delta === undefined),
  'Provide either quantity or delta.');

export const imageQuerySchema = z.object({
  productId: id,
});

export const catalogIdSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const productImageProductIdSchema = z.object({
  productId: id,
});

export const productImageIdSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const inventoryIdSchema = z.object({
  productId: id,
});

export const productImageUpdateSchema = z.object({
  productId: z.coerce.number().int().positive().optional(),
  displayOrder: z.coerce.number().int().min(0).optional(),
  isPrimary: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
}).strict();