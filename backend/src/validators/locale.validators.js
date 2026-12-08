import { z } from 'zod';

const localeEditSchema = z.object({
  language: z.enum(['en', 'mr']),
  scope: z.string().regex(/^(?:common|(?:admin|auth|customer)\/[a-z][a-z-]*)$/).max(64),
  key: z.string().min(1).max(200),
  value: z.string().min(1).max(2000),
}).strict();

export const localeUpdateSchema = z.object({
  storeId: z.enum(['10', '11']),
  edits: z.array(localeEditSchema).min(1).max(100),
}).strict();
