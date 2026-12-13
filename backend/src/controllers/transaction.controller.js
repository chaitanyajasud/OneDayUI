import {
  confirmCashPayment,
  createCustomerAdjustment,
  createOrder,
  createPayment,
  createShopLedgerEntry,
  getCustomerBalance,
  getDashboardSummary,
  getOrder,
  listPayments,
  listOrders,
  listTransactions,
  processOnlinePaymentCallback,
  refundPayment,
} from '../services/transaction.service.js';
import {
  assertRazorpayConfigured,
  createRazorpayOrder,
  isValidRazorpayWebhookSignature,
  processRazorpayWebhook,
  verifyRazorpayPayment,
} from '../services/razorpay.service.js';
import { requireIdempotencyKey, resolvePaymentMethod } from '../utils/transaction-domain.js';
import { createHmac, timingSafeEqual } from 'node:crypto';

function sendSuccess(response, data, message, status = 200) {
  response.status(status).json({ success: true, message, data });
}

export async function postOrder(request, response, next) {
  try {
    const key = requireIdempotencyKey(request.get('Idempotency-Key'));
    const order = await createOrder(request.validated.body, request.auth, key);
    sendSuccess(response, order, 'Order created successfully.', 201);
  } catch (error) {
    next(error);
  }
}

export async function getOrders(request, response, next) {
  try {
    const result = await listOrders({ actor: request.auth, filters: request.validated.query });
    sendSuccess(response, { ...result, page: request.validated.query.page, pageSize: request.validated.query.pageSize }, 'Orders retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getOrderById(request, response, next) {
  try {
    const customerId = request.auth.role === 'Admin' ? null : request.auth.userId;
    const order = await getOrder(request.validated.params.id, customerId);
    if (!order) {
      const error = new Error('Order not found.');
      error.statusCode = 404;
      throw error;
    }
    sendSuccess(response, order, 'Order retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function postPayment(request, response, next) {
  try {
    const key = requireIdempotencyKey(request.get('Idempotency-Key'));
    const isOnline = resolvePaymentMethod(request.validated.body.paymentMethod).value === 2;
    if (isOnline) assertRazorpayConfigured();
    const payment = await createPayment(request.validated.params.id, request.validated.body, request.auth, key);
    if (isOnline) {
      if (payment.paymentStatus === 'Successful') {
        sendSuccess(response, payment, 'Razorpay payment was already verified.', 200);
        return;
      }
      const gateway = await createRazorpayOrder(payment.paymentId, request.auth);
      sendSuccess(response, { ...payment, gateway }, 'Razorpay checkout is ready.', 201);
      return;
    }
    sendSuccess(response, payment, 'Payment request recorded as pending verification.', 201);
  } catch (error) {
    next(error);
  }
}

export async function verifyRazorpayCheckout(request, response, next) {
  try {
    const payment = await verifyRazorpayPayment(
      request.validated.params.paymentId,
      request.validated.body,
      request.auth,
    );
    sendSuccess(response, payment, 'Razorpay payment verified successfully.');
  } catch (error) {
    next(error);
  }
}

export async function razorpayWebhook(request, response, next) {
  try {
    const secret = (process.env.RAZORPAY_WEBHOOK_SECRET ?? '').trim();
    const signature = request.get('x-razorpay-signature') ?? '';
    if (secret.length < 32 || !request.rawBody) {
      const error = new Error('Razorpay webhook is not configured.');
      error.statusCode = 503;
      throw error;
    }
    if (!isValidRazorpayWebhookSignature(request.rawBody, signature, secret)) {
      const error = new Error('Razorpay webhook signature is invalid.');
      error.statusCode = 401;
      throw error;
    }
    sendSuccess(response, await processRazorpayWebhook(request.body), 'Razorpay webhook received.');
  } catch (error) {
    next(error);
  }
}

export async function confirmPayment(request, response, next) {
  try {
    const payment = await confirmCashPayment(request.validated.params.paymentId, request.auth.userId);
    sendSuccess(response, payment, 'Cash payment confirmed successfully.');
  } catch (error) {
    next(error);
  }
}

export async function postRefund(request, response, next) {
  try {
    const payment = await refundPayment(request.validated.params.paymentId);
    sendSuccess(response, payment, 'Payment refunded successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getOwnBalance(request, response, next) {
  try {
    sendSuccess(response, await getCustomerBalance(request.auth.userId), 'Customer balance retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getBalanceById(request, response, next) {
  try {
    sendSuccess(response, await getCustomerBalance(request.validated.params.id), 'Customer balance retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getTransactions(request, response, next) {
  try {
    const result = await listTransactions({ actor: request.auth, filters: request.validated.query });
    sendSuccess(response, { ...result, page: request.validated.query.page, pageSize: request.validated.query.pageSize }, 'Transactions retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getDashboard(request, response, next) {
  try {
    sendSuccess(response, await getDashboardSummary(request.validated.query), 'Dashboard summary retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function postCustomerAdjustment(request, response, next) {
  try {
    const entry = await createCustomerAdjustment(
      request.validated.params.id,
      request.validated.body,
      request.auth.userId,
    );
    sendSuccess(response, entry, 'Customer ledger adjustment recorded.', 201);
  } catch (error) {
    next(error);
  }
}

export async function postShopEntry(request, response, next) {
  try {
    const entry = await createShopLedgerEntry(request.validated.body);
    sendSuccess(response, entry, 'Shop ledger entry recorded.', 201);
  } catch (error) {
    next(error);
  }
}

export async function getPayments(request, response, next) {
  try {
    const result = await listPayments(request.validated.query);
    sendSuccess(response, { ...result, page: request.validated.query.page, pageSize: request.validated.query.pageSize }, 'Payments retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function getCustomerTransactions(request, response, next) {
  try {
    const customerId = request.auth.role === 'Admin'
      ? request.validated.params.id
      : request.auth.userId;
    const result = await listTransactions({
      actor: { ...request.auth, role: 'Admin' },
      filters: { ...request.validated.query, customerId },
    });
    sendSuccess(response, { ...result, page: request.validated.query.page, pageSize: request.validated.query.pageSize }, 'Customer transactions retrieved successfully.');
  } catch (error) {
    next(error);
  }
}

export async function paymentCallback(request, response, next) {
  try {
    const secret = process.env.PAYMENT_CALLBACK_SECRET;
    const signature = request.get('X-Payment-Signature') ?? '';
    if (!secret || secret.length < 32 || !request.rawBody) {
      const error = new Error('Payment callback is not configured.');
      error.statusCode = 503;
      throw error;
    }
    const expected = createHmac('sha256', secret).update(request.rawBody).digest();
    const supplied = Buffer.from(signature.replace(/^sha256=/, ''), 'hex');
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      const error = new Error('Payment callback signature is invalid.');
      error.statusCode = 401;
      throw error;
    }
    const payment = await processOnlinePaymentCallback(request.validated.body);
    sendSuccess(response, payment, 'Verified payment callback processed.');
  } catch (error) {
    next(error);
  }
}