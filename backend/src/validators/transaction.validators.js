import { z } from 'zod';

const paymentMethod = z.union([
  z.enum(['Cash', 'Online', 'UPI', '1', '2']),
  z.number().int().min(1).max(2),
]);
const sqlGuid = z.string().regex(
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  'Invalid UUID',
);

export const orderSchema = z.object({
  customerId: z.coerce.number().int().positive().optional(),
  creditSale: z.boolean().optional().default(false),
  items: z.array(z.object({
    productId: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().positive().max(100000),
  }).strict()).min(1).max(100),
}).strict();

export const orderIdSchema = z.object({ id: sqlGuid });
export const paymentIdSchema = z.object({ paymentId: sqlGuid });

export const orderListQuerySchema = z.object({
  customerId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const paymentSchema = z.object({
  amount: z.coerce.number().finite().positive().max(9999999999999999.99),
  paymentMethod,
}).strict();

export const razorpayVerificationSchema = z.object({
  razorpayOrderId: z.string().trim().min(1).max(150),
  razorpayPaymentId: z.string().trim().min(1).max(150),
  razorpaySignature: z.string().regex(/^[\da-f]{64}$/i),
}).strict();

export const paymentListQuerySchema = z.object({
  paymentStatus: z.coerce.number().int().min(1).max(4).optional().default(1),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const transactionQuerySchema = z.object({
  startDate: z.string().datetime({ offset: true }).optional(),
  endDate: z.string().datetime({ offset: true }).optional(),
  customerId: z.coerce.number().int().positive().optional(),
  paymentMethod: paymentMethod.optional(),
  paymentStatus: z.coerce.number().int().min(1).max(4).optional(),
  transactionType: z.coerce.number().int().min(1).max(5).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const balanceIdSchema = z.object({ id: z.coerce.number().int().positive() });

export const customerAdjustmentSchema = z.object({
  amount: z.coerce.number().finite().positive(),
  direction: z.enum(['Debit', 'Credit']),
  description: z.string().trim().min(1).max(300),
}).strict();

export const shopEntrySchema = z.object({
  entryType: z.enum(['Expense', 'Adjustment']),
  direction: z.enum(['Inflow', 'Outflow']),
  amount: z.coerce.number().finite().positive(),
  paymentMethod: paymentMethod.optional(),
  description: z.string().trim().min(1).max(300),
}).strict();

export const reportQuerySchema = z.object({
  startDate: z.string().datetime({ offset: true }).optional(),
  endDate: z.string().datetime({ offset: true }).optional(),
}).superRefine(({ startDate, endDate }, context) => {
  if (startDate && endDate && Date.parse(startDate) > Date.parse(endDate)) {
    context.addIssue({
      code: 'custom',
      path: ['endDate'],
      message: 'End date must be on or after start date.',
    });
  }
});

export const paymentCallbackSchema = z.object({
  paymentId: sqlGuid,
  status: z.enum(['Successful', 'Failed']),
  amount: z.coerce.number().finite().positive(),
  referenceNumber: z.string().trim().min(1).max(150),
}).strict();