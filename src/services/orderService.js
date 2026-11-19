import { apiRequest } from './apiClient.js';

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
    body: { Amount: payment.amount, PaymentMethod: payment.paymentMethod },
  });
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
  return result?.items ?? [];
}

export function getOrder(orderId, options = {}) {
  return apiRequest(`/orders/${encodeURIComponent(orderId)}`, options);
}

export function getDashboardSummary(query = {}, options = {}) {
  const params = new URLSearchParams(query);
  return apiRequest(`/dashboard/summary?${params}`, options);
}

export async function listPayments({ paymentStatus = 1, page = 1, pageSize = 50, ...options } = {}) {
  const params = new URLSearchParams({ paymentStatus, page, pageSize });
  const result = await apiRequest(`/payments?${params}`, options);
  return result?.items ?? [];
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