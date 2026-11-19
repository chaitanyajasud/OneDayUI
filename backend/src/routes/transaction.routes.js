import { Router } from 'express';
import * as controller from '../controllers/transaction.controller.js';
import { authenticate, authorizeRoles, authorizeSelfOrAdmin } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import {
  balanceIdSchema,
  customerAdjustmentSchema,
  orderIdSchema,
  orderListQuerySchema,
  orderSchema,
  paymentCallbackSchema,
  paymentListQuerySchema,
  paymentIdSchema,
  paymentSchema,
  razorpayVerificationSchema,
  reportQuerySchema,
  shopEntrySchema,
  transactionQuerySchema,
} from '../validators/transaction.validators.js';

const router = Router();
const signedIn = [authenticate, authorizeRoles('Admin', 'CSR', 'Customer')];
const adminOnly = [authenticate, authorizeRoles('Admin')];

router.post('/orders', ...signedIn, validate('body', orderSchema), controller.postOrder);
router.get('/orders', ...signedIn, validate('query', orderListQuerySchema), controller.getOrders);
router.get('/orders/:id', ...signedIn, validate('params', orderIdSchema), controller.getOrderById);
router.post('/orders/:id/payments', ...signedIn, validate('params', orderIdSchema), validate('body', paymentSchema), controller.postPayment);
router.post('/payments/razorpay/webhook', controller.razorpayWebhook);
router.post('/payments/:paymentId/razorpay/verify', ...signedIn, validate('params', paymentIdSchema), validate('body', razorpayVerificationSchema), controller.verifyRazorpayCheckout);

router.patch('/payments/:paymentId/confirm', ...adminOnly, validate('params', paymentIdSchema), controller.confirmPayment);
router.post('/payments/:paymentId/refund', ...adminOnly, validate('params', paymentIdSchema), controller.postRefund);
router.post('/payments/callback', validate('body', paymentCallbackSchema), controller.paymentCallback);
router.get('/payments', ...adminOnly, validate('query', paymentListQuerySchema), controller.getPayments);

router.get('/customers/balance', ...signedIn, controller.getOwnBalance);
router.get('/customers/:id/balance', authenticate, validate('params', balanceIdSchema), authorizeSelfOrAdmin, controller.getBalanceById);
router.post('/customers/:id/adjustments', ...adminOnly, validate('params', balanceIdSchema), validate('body', customerAdjustmentSchema), controller.postCustomerAdjustment);

router.get('/transactions/customer', ...signedIn, validate('query', transactionQuerySchema), controller.getTransactions);
router.get('/transactions/customer/:id', authenticate, validate('params', balanceIdSchema), authorizeSelfOrAdmin, validate('query', transactionQuerySchema), controller.getCustomerTransactions);
router.get('/transactions', ...adminOnly, validate('query', transactionQuerySchema), controller.getTransactions);
router.post('/transactions/shop-ledger', ...adminOnly, validate('body', shopEntrySchema), controller.postShopEntry);
router.get('/dashboard/summary', ...adminOnly, validate('query', reportQuerySchema), controller.getDashboard);

export default router;