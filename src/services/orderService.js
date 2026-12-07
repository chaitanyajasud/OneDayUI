import { ApiError, apiRequest, requireArrayResponse } from './apiClient.js';

function newIdempotencyKey() {
  return globalThis.crypto?.randomUUID?.()
    ?? `retailshop-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createOrder(order, idempotencyKey = newIdempotencyKey(), options = {}) {
  return apiRequest('/orders', {
    ...options,
    method: 'POST',
    headers: { ...options.headers, 'Idempotency-Key': idempotencyKey },
    body: order,
  });
}

export function createPayment(orderId, payment, idempotencyKey = newIdempotencyKey(), options = {}) {
  return apiRequest(`/orders/${encodeURIComponent(orderId)}/payments`, {
    ...options,
    method: 'POST',
    headers: { ...options.headers, 'Idempotency-Key': idempotencyKey },
    body: { amount: payment.amount, paymentMethod: payment.paymentMethod },
  });
}

export async function createCashPayment(orderId, amount, idempotencyKey = newIdempotencyKey(), options = {}) {
  const payment = await createPayment(orderId, { amount, paymentMethod: 'Cash' }, idempotencyKey, options);
  const confirmedPayment = payment.paymentStatus === 'Successful'
    ? payment
    : await confirmCashPayment(payment.paymentId, options);
  if (confirmedPayment?.paymentStatus !== 'Successful') {
    throw new ApiError('Cash payment was not confirmed successfully.', 502, confirmedPayment);
  }
  return confirmedPayment;
}

export function verifyRazorpayPayment(paymentId, payment, options = {}) {
  return apiRequest(`/payments/${encodeURIComponent(paymentId)}/razorpay/verify`, {
    ...options,
    method: 'POST',
    body: {
      razorpayOrderId: payment.razorpay_order_id,
      razorpayPaymentId: payment.razorpay_payment_id,
      razorpaySignature: payment.razorpay_signature,
    },
  });
}

export async function listOrders({ page = 1, pageSize = 25, customerId, ...options } = {}) {
  const params = new URLSearchParams({ page, pageSize });
  if (customerId !== undefined) params.set('customerId', customerId);
  const result = await apiRequest(`/orders?${params}`, options);
  return requireArrayResponse(result, 'orders');
}

export function getOrder(orderId, options = {}) {
  return apiRequest(`/orders/${encodeURIComponent(orderId)}`, options);
}

export function getDashboardSummary(query = {}, options = {}) {
  const params = new URLSearchParams(query);
  return apiRequest(`/dashboard/summary?${params}`, options).then((summary) => {
    const fields = [
      'totalSales',
      'cashCollected',
      'onlineCollected',
      'creditGiven',
      'creditCollected',
      'outstandingCustomerCredit',
      'refundTotal',
    ];
    if (!summary || typeof summary !== 'object' || Array.isArray(summary)
      || fields.some((field) => typeof summary[field] !== 'number' || !Number.isFinite(summary[field]))) {
      throw new ApiError('The financial summary response is invalid.', 502, summary);
    }
    return summary;
  });
}

export async function listPayments({ paymentStatus = 1, page = 1, pageSize = 50, ...options } = {}) {
  const params = new URLSearchParams({ paymentStatus, page, pageSize });
  const result = await apiRequest(`/payments?${params}`, options);
  return requireArrayResponse(result, 'payments');
}

export function confirmCashPayment(paymentId, options = {}) {
  return apiRequest(`/payments/${encodeURIComponent(paymentId)}/confirm`, { ...options, method: 'PATCH' });
}

export function refundPayment(paymentId, options = {}) {
  return apiRequest(`/payments/${encodeURIComponent(paymentId)}/refund`, { ...options, method: 'POST' });
}

export function listTransactions(query = {}, options = {}) {
  const params = new URLSearchParams(query);
  return apiRequest(`/transactions?${params}`, options);
}

export function getCustomerBalance(customerId, options = {}) {
  const path = customerId === undefined ? '/customers/balance' : `/customers/${encodeURIComponent(customerId)}/balance`;
  return apiRequest(path, options);
}

export function listCustomerTransactions(query = {}, options = {}) {
  const params = new URLSearchParams(query);
  return apiRequest(`/transactions/customer?${params}`, options);
}