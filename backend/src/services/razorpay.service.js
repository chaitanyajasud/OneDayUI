import { createHmac, timingSafeEqual } from 'node:crypto';
import sql from 'mssql/msnodesqlv8.js';
import { getDatabasePool, rollbackDatabaseTransaction } from '../config/database.js';
import { amountToCents } from '../utils/transaction-domain.js';
import { confirmVerifiedOnlinePayment } from './transaction.service.js';

const RAZORPAY_API = 'https://api.razorpay.com/v1';

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getConfiguration() {
  const keyId = (process.env.RAZORPAY_KEY_ID ?? '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET ?? '').trim();
  const mode = (process.env.RAZORPAY_MODE ?? 'test').toLowerCase();
  const expectedPrefix = mode === 'live' ? 'rzp_live_' : 'rzp_test_';
  if (!['test', 'live'].includes(mode) || !keyId.startsWith(expectedPrefix) || !keySecret) {
    throw httpError(503, 'Razorpay credentials do not match the configured test or live mode.');
  }
  return { keyId, keySecret, mode };
}

export function assertRazorpayConfigured() {
  const { keyId, mode } = getConfiguration();
  return { keyId, mode };
}

export function isValidRazorpaySignature(orderId, paymentId, signature, keySecret) {
  const expected = createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function isValidRazorpayWebhookSignature(rawBody, signature, webhookSecret) {
  if (!Buffer.isBuffer(rawBody) || !/^[\da-f]{64}$/i.test(signature) || !webhookSecret) return false;
  const expected = createHmac('sha256', webhookSecret).update(rawBody).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function razorpayRequest(path, { method = 'GET', body, keyId, keySecret }) {
  let response;
  try {
    response = await fetch(`${RAZORPAY_API}${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12000),
    });
  } catch (error) {
    console.error('Razorpay request failed.', error);
    throw httpError(502, 'Razorpay could not be reached. Check the API connection and try again.');
  }
  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    console.error('Razorpay returned an unreadable response.', error);
    throw httpError(502, 'Razorpay returned an unreadable response.');
  }
  if (!response.ok) {
    throw httpError(502, payload?.error?.description ?? 'Razorpay could not process the payment request.');
  }
  return payload;
}

function customerFilter(actor) {
  return actor.role === 'Admin' || actor.role === 'CSR' ? null : actor.userId;
}

export async function createRazorpayOrder(paymentId, actor) {
  const configuration = getConfiguration();
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const result = await new sql.Request(transaction)
      .input('PaymentId', sql.UniqueIdentifier, paymentId)
      .input('CustomerId', sql.Int, customerFilter(actor))
      .query(`SELECT p.PaymentId, p.OrderId, p.CustomerId, p.Amount, p.PaymentMethod,
          p.PaymentStatus, p.GatewayOrderId
        FROM transactions.Payments AS p WITH (UPDLOCK, HOLDLOCK)
        WHERE p.PaymentId = @PaymentId AND (@CustomerId IS NULL OR p.CustomerId = @CustomerId)`);
    const payment = result.recordset[0];
    if (!payment) throw httpError(404, 'Payment not found.');
    if (Number(payment.PaymentMethod) !== 2) throw httpError(409, 'Only online payments can use Razorpay.');
    if (Number(payment.PaymentStatus) !== 1) throw httpError(409, 'Only pending payments can be opened in Razorpay.');

    let orderId = payment.GatewayOrderId;
    if (!orderId) {
      const createdOrder = await razorpayRequest('/orders', {
        method: 'POST',
        keyId: configuration.keyId,
        keySecret: configuration.keySecret,
        body: {
          amount: amountToCents(payment.Amount),
          currency: 'INR',
          receipt: String(payment.PaymentId),
          notes: { paymentId: String(payment.PaymentId), orderId: String(payment.OrderId) },
        },
      });
      if (typeof createdOrder.id !== 'string' || !createdOrder.id.startsWith('order_')) {
        throw httpError(502, 'Razorpay did not return a valid order identifier.');
      }
      orderId = createdOrder.id;
      await new sql.Request(transaction)
        .input('PaymentId', sql.UniqueIdentifier, paymentId)
        .input('GatewayOrderId', sql.NVarChar(150), orderId)
        .query(`UPDATE transactions.Payments SET GatewayOrderId = @GatewayOrderId
          WHERE PaymentId = @PaymentId AND PaymentStatus = 1 AND GatewayOrderId IS NULL`);
    }

    await transaction.commit();
    return {
      keyId: configuration.keyId,
      mode: configuration.mode,
      orderId,
      amount: amountToCents(payment.Amount),
      currency: 'INR',
    };
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    throw error;
  }
}

export async function verifyRazorpayPayment(paymentId, input, actor) {
  const configuration = getConfiguration();
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('PaymentId', sql.UniqueIdentifier, paymentId)
    .input('CustomerId', sql.Int, customerFilter(actor))
    .query(`SELECT PaymentId, OrderId, CustomerId, Amount, PaymentMethod, PaymentStatus,
        ReferenceNumber, GatewayOrderId
      FROM transactions.Payments
      WHERE PaymentId = @PaymentId AND (@CustomerId IS NULL OR CustomerId = @CustomerId)`);
  const payment = result.recordset[0];
  if (!payment) throw httpError(404, 'Payment not found.');
  if (Number(payment.PaymentMethod) !== 2) throw httpError(409, 'Payment is not an online payment.');
  if (payment.GatewayOrderId !== input.razorpayOrderId) {
    throw httpError(409, 'Razorpay order does not match this payment.');
  }

  if (!isValidRazorpaySignature(
    input.razorpayOrderId,
    input.razorpayPaymentId,
    input.razorpaySignature,
    configuration.keySecret,
  )) {
    throw httpError(401, 'Razorpay payment signature is invalid.');
  }

  await assertCapturedProviderPayment(
    input.razorpayOrderId,
    input.razorpayPaymentId,
    amountToCents(payment.Amount),
    configuration,
  );

  if (Number(payment.PaymentStatus) === 2) {
    if (payment.ReferenceNumber !== input.razorpayPaymentId) {
      throw httpError(409, 'Payment was already completed with a different provider reference.');
    }
    return {
      paymentId: payment.PaymentId,
      orderId: payment.OrderId,
      amount: Number(payment.Amount),
      paymentMethod: 'Online',
      paymentStatus: 'Successful',
      referenceNumber: payment.ReferenceNumber,
    };
  }
  if (Number(payment.PaymentStatus) !== 1) throw httpError(409, 'Only pending payments can be verified.');

  return confirmVerifiedOnlinePayment(paymentId, input.razorpayPaymentId);
}

async function assertCapturedProviderPayment(orderId, paymentId, amount, configuration) {
  const providerPayment = await razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`, configuration);
  if (providerPayment.order_id !== orderId
    || providerPayment.currency !== 'INR'
    || Number(providerPayment.amount) !== amount
    || providerPayment.status !== 'captured') {
    throw httpError(409, 'Razorpay payment is not captured for the expected amount and currency.');
  }
}

export async function processRazorpayWebhook(event) {
  if (event?.event !== 'payment.captured') {
    return { received: true, ignored: true };
  }

  const providerPayment = event.payload?.payment?.entity;
  if (!providerPayment
    || typeof providerPayment.id !== 'string'
    || typeof providerPayment.order_id !== 'string'
    || providerPayment.status !== 'captured') {
    throw httpError(400, 'Razorpay capture webhook payload is invalid.');
  }

  const configuration = getConfiguration();
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('GatewayOrderId', sql.NVarChar(150), providerPayment.order_id)
    .query(`SELECT PaymentId, OrderId, Amount, PaymentMethod, PaymentStatus, ReferenceNumber
      FROM transactions.Payments WHERE GatewayOrderId = @GatewayOrderId`);
  const payment = result.recordset[0];
  if (!payment) return { received: true, ignored: true };
  if (Number(payment.PaymentMethod) !== 2
    || providerPayment.currency !== 'INR'
    || Number(providerPayment.amount) !== amountToCents(payment.Amount)) {
    throw httpError(409, 'Razorpay capture does not match the recorded payment.');
  }

  await assertCapturedProviderPayment(
    providerPayment.order_id,
    providerPayment.id,
    amountToCents(payment.Amount),
    configuration,
  );

  if (Number(payment.PaymentStatus) === 2 && payment.ReferenceNumber !== providerPayment.id) {
    throw httpError(409, 'Payment was already completed with a different provider reference.');
  }
  if (Number(payment.PaymentStatus) !== 1 && Number(payment.PaymentStatus) !== 2) {
    return { received: true, ignored: true };
  }

  await confirmVerifiedOnlinePayment(payment.PaymentId, providerPayment.id);
  return { received: true, ignored: false };
}
