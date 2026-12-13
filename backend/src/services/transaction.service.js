import sql from 'mssql/msnodesqlv8.js';
import { getDatabasePool, getUserTableSqlName, rollbackDatabaseTransaction } from '../config/database.js';
import { isUniqueConstraintError } from '../utils/sql-errors.js';
import {
  amountToCents,
  calculateShippingCents,
  centsToAmount,
  normalizeOrderItems,
  paymentStatuses,
  requestFingerprint,
  resolvePaymentMethod,
} from '../utils/transaction-domain.js';

const orderStatusNames = new Map([[0, 'Pending'], [1, 'Confirmed'], [2, 'Cancelled']]);
const ledgerType = { creditSale: 1, paymentReceived: 2, refund: 3, adjustment: 4 };
const shopEntryType = { cashInflow: 1, onlineInflow: 2, refund: 3, expense: 4, adjustment: 5 };
const direction = { inflow: 1, outflow: 2 };

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function sameHash(left, right) {
  return Buffer.isBuffer(left) && Buffer.isBuffer(right) && left.length === right.length && left.equals(right);
}

async function assertActiveCustomer(transaction, customerId) {
  const customerRoleCondition = process.env.DB_USER_TABLE === 'One_User'
    ? "[Role] IN (N'Customer', N'User')"
    : '[Role] = 2';
  const result = await new sql.Request(transaction)
    .input('CustomerId', sql.Int, customerId)
    .query(`SELECT Id FROM ${getUserTableSqlName()} WITH (UPDLOCK, HOLDLOCK)
      WHERE Id = @CustomerId AND [Status] = 1 AND ${customerRoleCondition}`);
  if (!result.recordset.length) {
    throw httpError(400, 'Selected user is not an active customer.');
  }
}

function mapOrder(row) {
  return {
    orderId: row.OrderId,
    customerId: row.CustomerId,
    customerName: row.CustomerName,
    createdByUserId: row.CreatedByUserId,
    createdByName: row.CreatedByName,
    orderDate: row.OrderDate,
    totalAmount: Number(row.TotalAmount),
    shippingAmount: Number(row.ShippingAmount ?? 0),
    status: orderStatusNames.get(Number(row.Status)) ?? 'Unknown',
    createdAt: row.CreatedAt,
    items: JSON.parse(row.ItemsJson ?? '[]').map((item) => ({
      orderItemId: item.OrderItemId,
      productId: item.ProductId,
      productName: item.ProductName,
      unitPrice: Number(item.UnitPrice),
      quantity: item.Quantity,
      lineTotal: Number(item.LineTotal),
    })),
  };
}

function mapPayment(row) {
  return {
    paymentId: row.PaymentId,
    orderId: row.OrderId,
    customerId: row.CustomerId,
    amount: Number(row.Amount),
    paymentMethod: Number(row.PaymentMethod) === 1 ? 'Cash' : 'Online',
    paymentStatus: paymentStatuses.get(Number(row.PaymentStatus)) ?? 'Unknown',
    referenceNumber: row.ReferenceNumber,
    paidAt: row.PaidAt,
    createdAt: row.CreatedAt,
  };
}

async function findOrderByKey(pool, key) {
  const result = await pool.request().input('IdempotencyKey', sql.NVarChar(150), key)
    .query('SELECT TOP (1) OrderId, RequestHash FROM transactions.Orders WHERE IdempotencyKey = @IdempotencyKey');
  return result.recordset[0] ?? null;
}

export async function getOrder(orderId, customerId = null) {
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('OrderId', sql.UniqueIdentifier, orderId)
    .input('CustomerId', sql.Int, customerId)
    .query(`SELECT o.OrderId, o.CustomerId, o.CreatedByUserId,
      LTRIM(RTRIM(CONCAT(ISNULL(customer.FirstName, N''), N' ', ISNULL(customer.LastName, N'')))) AS CustomerName,
      LTRIM(RTRIM(CONCAT(ISNULL(creator.FirstName, N''), N' ', ISNULL(creator.LastName, N'')))) AS CreatedByName,
      o.OrderDate, o.TotalAmount, o.ShippingAmount, o.[Status], o.CreatedAt,
      COALESCE((SELECT oi.OrderItemId, oi.ProductId, oi.ProductName, oi.UnitPrice, oi.Quantity, oi.LineTotal
        FROM transactions.OrderItems AS oi WHERE oi.OrderId = o.OrderId FOR JSON PATH), '[]') AS ItemsJson
      FROM transactions.Orders AS o
      LEFT JOIN ${getUserTableSqlName()} AS customer ON customer.Id = o.CustomerId
      LEFT JOIN ${getUserTableSqlName()} AS creator ON creator.Id = o.CreatedByUserId
      WHERE o.OrderId = @OrderId AND (@CustomerId IS NULL OR o.CustomerId = @CustomerId)`);
  return result.recordset[0] ? mapOrder(result.recordset[0]) : null;
}

export async function createOrder(input, actor, idempotencyKey) {
  const customerId = actor.role === 'Admin' ? (input.customerId ?? actor.userId) : actor.userId;
  if (actor.role !== 'Admin' && input.customerId !== undefined) throw httpError(403, 'Customers cannot choose an order customer.');
  if (input.creditSale && actor.role !== 'Admin') throw httpError(403, 'Only an admin can create a credit sale.');
  const items = normalizeOrderItems(input.items);
  if (items.some((item) => item.quantity > 100000)) throw httpError(400, 'Requested quantity is too large.');
  const hash = requestFingerprint({ customerId, items, creditSale: input.creditSale });
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    const replay = await new sql.Request(transaction)
      .input('IdempotencyKey', sql.NVarChar(150), idempotencyKey)
      .query(`SELECT TOP (1) OrderId, RequestHash FROM transactions.Orders WITH (UPDLOCK, HOLDLOCK)
        WHERE IdempotencyKey = @IdempotencyKey`);
    if (replay.recordset.length) {
      if (!sameHash(replay.recordset[0].RequestHash, hash)) throw httpError(409, 'Idempotency key was already used with a different order request.');
      const orderId = replay.recordset[0].OrderId;
      await transaction.commit();
      return getOrder(orderId, actor.role === 'Admin' ? null : actor.userId);
    }

    if (actor.role === 'Admin' && input.customerId !== undefined) {
      await assertActiveCustomer(transaction, customerId);
    }

    const productRequest = new sql.Request(transaction);
    const productParameters = items.map((item, index) => {
      const name = `ProductId${index}`;
      productRequest.input(name, sql.Int, item.productId);
      return `@${name}`;
    });
    const products = await productRequest.query(`SELECT p.ProductId, p.Name, p.Price, i.Quantity
      FROM dbo.Products AS p
      LEFT JOIN dbo.Inventories AS i WITH (UPDLOCK, HOLDLOCK) ON i.ProductId = p.ProductId
      WHERE p.ProductId IN (${productParameters.join(', ')})`);
    if (products.recordset.length !== items.length) throw httpError(409, 'One or more products no longer exist.');
    const productById = new Map(products.recordset.map((product) => [product.ProductId, product]));
    let totalCents = 0;
    const pricedItems = items.map((item) => {
      const product = productById.get(item.productId);
      if (!product || product.Quantity === null || product.Quantity < item.quantity) {
        throw httpError(409, `Insufficient inventory for product ${item.productId}.`);
      }
      const unitPriceCents = amountToCents(product.Price);
      const lineTotalCents = unitPriceCents * item.quantity;
      totalCents += lineTotalCents;
      if (!Number.isSafeInteger(totalCents)) throw httpError(400, 'Order total is too large.');
      return {
        ...item,
        productName: product.Name,
        unitPrice: centsToAmount(unitPriceCents),
        lineTotal: centsToAmount(lineTotalCents),
      };
    });

    const shippingCents = calculateShippingCents(totalCents);
    const orderTotalCents = totalCents + shippingCents;
    if (!Number.isSafeInteger(orderTotalCents)) throw httpError(400, 'Order total is too large.');
    const inserted = await new sql.Request(transaction)
      .input('CustomerId', sql.Int, customerId)
      .input('TotalAmount', sql.Decimal(18, 2), centsToAmount(orderTotalCents))
      .input('ShippingAmount', sql.Decimal(18, 2), centsToAmount(shippingCents))
      .input('Status', sql.Int, 1)
      .input('CreatedByUserId', sql.Int, actor.userId)
      .input('IdempotencyKey', sql.NVarChar(150), idempotencyKey)
      .input('RequestHash', sql.VarBinary(32), hash)
      .query(`INSERT INTO transactions.Orders (CustomerId, TotalAmount, ShippingAmount, [Status], CreatedByUserId, IdempotencyKey, RequestHash)
        OUTPUT INSERTED.OrderId
        VALUES (@CustomerId, @TotalAmount, @ShippingAmount, @Status, @CreatedByUserId, @IdempotencyKey, @RequestHash)`);
    const orderId = inserted.recordset[0].OrderId;

    for (const [index, item] of pricedItems.entries()) {
      const request = new sql.Request(transaction)
        .input('OrderId', sql.UniqueIdentifier, orderId)
        .input('ProductId', sql.Int, item.productId)
        .input('ProductName', sql.NVarChar(200), item.productName)
        .input('UnitPrice', sql.Decimal(18, 2), item.unitPrice)
        .input('Quantity', sql.Int, item.quantity)
        .input('LineTotal', sql.Decimal(18, 2), item.lineTotal);
      await request.query(`INSERT INTO transactions.OrderItems (OrderId, ProductId, ProductName, UnitPrice, Quantity, LineTotal)
        VALUES (@OrderId, @ProductId, @ProductName, @UnitPrice, @Quantity, @LineTotal)`);

      const stock = await new sql.Request(transaction)
        .input('ProductId', sql.Int, item.productId)
        .input('Quantity', sql.Int, item.quantity)
        .query(`UPDATE dbo.Inventories SET Quantity = Quantity - @Quantity
          WHERE ProductId = @ProductId AND Quantity >= @Quantity`);
      if (!stock.rowsAffected[0]) throw httpError(409, `Insufficient inventory for product ${item.productId}.`);
    }

    if (input.creditSale) {
      await new sql.Request(transaction)
        .input('CustomerId', sql.Int, customerId)
        .input('OrderId', sql.UniqueIdentifier, orderId)
        .input('EntryType', sql.Int, ledgerType.creditSale)
        .input('Debit', sql.Decimal(18, 2), centsToAmount(totalCents))
        .input('CreatedByUserId', sql.Int, actor.userId)
        .input('Description', sql.NVarChar(300), `Credit sale for order ${orderId}`)
        .query(`INSERT INTO transactions.CustomerLedgerEntries (CustomerId, OrderId, EntryType, Debit, Credit, Description, CreatedByUserId)
          VALUES (@CustomerId, @OrderId, @EntryType, @Debit, 0, @Description, @CreatedByUserId)`);
    }

    await transaction.commit();
    return getOrder(orderId, actor.role === 'Admin' ? null : actor.userId);
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    if (isUniqueConstraintError(error)) {
      const replay = await findOrderByKey(pool, idempotencyKey);
      if (replay) {
        if (!sameHash(replay.RequestHash, hash)) throw httpError(409, 'Idempotency key was already used with a different order request.');
        return getOrder(replay.OrderId, actor.role === 'Admin' ? null : actor.userId);
      }
    }
    throw error;
  }
}

export async function listOrders({ actor, filters }) {
  const pool = await getDatabasePool();
  const customerId = actor.role === 'Admin' ? (filters.customerId ?? null) : actor.userId;
  const result = await pool.request()
    .input('CustomerId', sql.Int, customerId)
    .input('Offset', sql.Int, (filters.page - 1) * filters.pageSize)
    .input('PageSize', sql.Int, filters.pageSize)
    .query(`SELECT o.OrderId, o.CustomerId, o.OrderDate, o.TotalAmount, o.ShippingAmount, o.[Status], o.CreatedAt,
      COALESCE((SELECT oi.OrderItemId, oi.ProductId, oi.ProductName, oi.UnitPrice, oi.Quantity, oi.LineTotal
        FROM transactions.OrderItems AS oi WHERE oi.OrderId = o.OrderId FOR JSON PATH), '[]') AS ItemsJson
      FROM transactions.Orders AS o WHERE @CustomerId IS NULL OR o.CustomerId = @CustomerId
      ORDER BY o.OrderDate DESC OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
      SELECT COUNT_BIG(1) AS Total FROM transactions.Orders
      WHERE @CustomerId IS NULL OR CustomerId = @CustomerId`);
  return { items: result.recordsets[0].map(mapOrder), total: Number(result.recordsets[1][0].Total) };
}

export async function createPayment(orderId, input, actor, idempotencyKey) {
  const method = resolvePaymentMethod(input.paymentMethod);
  const amountCents = amountToCents(input.amount);
  if (amountCents <= 0) throw httpError(400, 'Payment amount must be at least one cent.');
  const hash = requestFingerprint({ orderId, customerId: actor.userId, paymentMethod: method.value, amountCents });
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    const replay = await new sql.Request(transaction)
      .input('IdempotencyKey', sql.NVarChar(150), idempotencyKey)
      .query(`SELECT TOP (1) PaymentId, RequestHash FROM transactions.Payments WITH (UPDLOCK, HOLDLOCK)
        WHERE IdempotencyKey = @IdempotencyKey`);
    if (replay.recordset.length) {
      if (!sameHash(replay.recordset[0].RequestHash, hash)) throw httpError(409, 'Idempotency key was already used with a different payment request.');
      const paymentId = replay.recordset[0].PaymentId;
      await transaction.commit();
      return getPayment(paymentId);
    }

    const orderResult = await new sql.Request(transaction)
      .input('OrderId', sql.UniqueIdentifier, orderId)
      .input('CustomerId', sql.Int, actor.role === 'Admin' ? null : actor.userId)
      .query(`SELECT OrderId, CustomerId, TotalAmount, [Status] FROM transactions.Orders WITH (UPDLOCK, HOLDLOCK)
        WHERE OrderId = @OrderId AND (@CustomerId IS NULL OR CustomerId = @CustomerId)`);
    const order = orderResult.recordset[0];
    if (!order) throw httpError(404, 'Order not found.');
    if (Number(order.Status) !== 1) throw httpError(409, 'Only confirmed orders can be paid.');

    const paidResult = await new sql.Request(transaction)
      .input('OrderId', sql.UniqueIdentifier, orderId)
      .query('SELECT COALESCE(SUM(Amount), 0) AS Paid FROM transactions.Payments WHERE OrderId = @OrderId AND PaymentStatus = 2');
    const remaining = amountToCents(order.TotalAmount) - amountToCents(paidResult.recordset[0].Paid);
    if (amountCents > remaining) throw httpError(409, 'Payment exceeds the remaining order balance.');

    const inserted = await new sql.Request(transaction)
      .input('OrderId', sql.UniqueIdentifier, orderId)
      .input('CustomerId', sql.Int, order.CustomerId)
      .input('Amount', sql.Decimal(18, 2), centsToAmount(amountCents))
      .input('PaymentMethod', sql.Int, method.value)
      .input('PaymentStatus', sql.Int, 1)
      .input('IdempotencyKey', sql.NVarChar(150), idempotencyKey)
      .input('RequestHash', sql.VarBinary(32), hash)
      .query(`INSERT INTO transactions.Payments (OrderId, CustomerId, Amount, PaymentMethod, PaymentStatus, IdempotencyKey, RequestHash)
        OUTPUT INSERTED.PaymentId
        VALUES (@OrderId, @CustomerId, @Amount, @PaymentMethod, @PaymentStatus, @IdempotencyKey, @RequestHash)`);
    const paymentId = inserted.recordset[0].PaymentId;
    await transaction.commit();
    return getPayment(paymentId);
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    if (isUniqueConstraintError(error)) {
      const existing = await pool.request().input('IdempotencyKey', sql.NVarChar(150), idempotencyKey)
        .query('SELECT TOP (1) PaymentId, RequestHash FROM transactions.Payments WHERE IdempotencyKey = @IdempotencyKey');
      if (existing.recordset.length) {
        if (!sameHash(existing.recordset[0].RequestHash, hash)) throw httpError(409, 'Idempotency key was already used with a different payment request.');
        return getPayment(existing.recordset[0].PaymentId);
      }
    }
    throw error;
  }
}

export async function getPayment(paymentId) {
  const pool = await getDatabasePool();
  const result = await pool.request().input('PaymentId', sql.UniqueIdentifier, paymentId)
    .query(`SELECT PaymentId, OrderId, CustomerId, Amount, PaymentMethod, PaymentStatus,
      ReferenceNumber, PaidAt, CreatedAt FROM transactions.Payments WHERE PaymentId = @PaymentId`);
  return result.recordset[0] ? mapPayment(result.recordset[0]) : null;
}

export async function listPayments({ paymentStatus, page, pageSize }) {
  const pool = await getDatabasePool();
  const result = await pool.request()
    .input('PaymentStatus', sql.Int, paymentStatus)
    .input('Offset', sql.Int, (page - 1) * pageSize)
    .input('PageSize', sql.Int, pageSize)
    .query(`SELECT PaymentId, OrderId, CustomerId, Amount, PaymentMethod, PaymentStatus,
        ReferenceNumber, PaidAt, CreatedAt
      FROM transactions.Payments WHERE (@PaymentStatus IS NULL OR PaymentStatus = @PaymentStatus)
      ORDER BY CreatedAt DESC OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
      SELECT COUNT_BIG(1) AS Total FROM transactions.Payments
      WHERE (@PaymentStatus IS NULL OR PaymentStatus = @PaymentStatus)`);
  return {
    items: result.recordsets[0].map(mapPayment),
    total: Number(result.recordsets[1][0].Total),
  };
}

async function confirmPaymentCollection(paymentId, actorUserId, expectedMethod, referenceNumber = null) {
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const result = await new sql.Request(transaction).input('PaymentId', sql.UniqueIdentifier, paymentId)
      .query(`SELECT p.PaymentId, p.OrderId, p.CustomerId, p.Amount, p.PaymentMethod, p.PaymentStatus, p.ReferenceNumber
        FROM transactions.Payments AS p WITH (UPDLOCK, HOLDLOCK) WHERE p.PaymentId = @PaymentId`);
    const payment = result.recordset[0];
    if (!payment) throw httpError(404, 'Payment not found.');
    if (Number(payment.PaymentStatus) === 2) {
      if (expectedMethod === 2 && payment.ReferenceNumber !== referenceNumber) {
        throw httpError(409, 'Payment was already completed with a different provider reference.');
      }
      await transaction.commit();
      return getPayment(paymentId);
    }
    if (Number(payment.PaymentMethod) !== expectedMethod) {
      throw httpError(409, expectedMethod === 1 ? 'Only cash payments can be confirmed here.' : 'Only online payments can be confirmed by this callback.');
    }
    if (Number(payment.PaymentStatus) !== 1) throw httpError(409, 'Only pending payments can be confirmed.');

    const total = await new sql.Request(transaction)
      .input('OrderId', sql.UniqueIdentifier, payment.OrderId)
      .input('PaymentId', sql.UniqueIdentifier, paymentId)
      .query(`SELECT o.TotalAmount, COALESCE(SUM(CASE WHEN p.PaymentStatus = 2 AND p.PaymentId <> @PaymentId THEN p.Amount ELSE 0 END), 0) AS OtherPaid
        FROM transactions.Orders AS o WITH (UPDLOCK, HOLDLOCK)
        LEFT JOIN transactions.Payments AS p ON p.OrderId = o.OrderId
        WHERE o.OrderId = @OrderId GROUP BY o.TotalAmount`);
    if (!total.recordset.length || amountToCents(payment.Amount) + amountToCents(total.recordset[0].OtherPaid) > amountToCents(total.recordset[0].TotalAmount)) {
      throw httpError(409, 'Payment would overpay the order.');
    }

    const updatePayment = new sql.Request(transaction).input('PaymentId', sql.UniqueIdentifier, paymentId);
    if (referenceNumber) updatePayment.input('ReferenceNumber', sql.NVarChar(150), referenceNumber);
    await updatePayment.query(`UPDATE transactions.Payments SET PaymentStatus = 2, PaidAt = SYSUTCDATETIME()
      ${referenceNumber ? ', ReferenceNumber = @ReferenceNumber' : ''} WHERE PaymentId = @PaymentId`);

    const debtResult = await new sql.Request(transaction).input('CustomerId', sql.Int, payment.CustomerId)
      .query('SELECT COALESCE(SUM(Debit - Credit), 0) AS Outstanding FROM transactions.CustomerLedgerEntries WHERE CustomerId = @CustomerId');
    const debtCents = Math.max(0, amountToCents(debtResult.recordset[0].Outstanding));
    const appliedCreditCents = Math.min(debtCents, amountToCents(payment.Amount));
    if (appliedCreditCents > 0) {
      await new sql.Request(transaction)
        .input('CustomerId', sql.Int, payment.CustomerId)
        .input('OrderId', sql.UniqueIdentifier, payment.OrderId)
        .input('PaymentId', sql.UniqueIdentifier, paymentId)
        .input('EntryType', sql.Int, ledgerType.paymentReceived)
        .input('Credit', sql.Decimal(18, 2), centsToAmount(appliedCreditCents))
        .input('CreatedByUserId', sql.Int, actorUserId)
        .input('Description', sql.NVarChar(300), expectedMethod === 1 ? 'Confirmed cash payment' : 'Verified online payment')
        .query(`INSERT INTO transactions.CustomerLedgerEntries (CustomerId, OrderId, PaymentId, EntryType, Debit, Credit, Description, CreatedByUserId)
          VALUES (@CustomerId, @OrderId, @PaymentId, @EntryType, 0, @Credit, @Description, @CreatedByUserId)`);
    }
    await new sql.Request(transaction)
      .input('OrderId', sql.UniqueIdentifier, payment.OrderId)
      .input('PaymentId', sql.UniqueIdentifier, paymentId)
      .input('EntryType', sql.Int, expectedMethod === 1 ? shopEntryType.cashInflow : shopEntryType.onlineInflow)
      .input('PaymentMethod', sql.Int, Number(payment.PaymentMethod))
      .input('Direction', sql.Int, direction.inflow)
      .input('Amount', sql.Decimal(18, 2), Number(payment.Amount))
      .input('Description', sql.NVarChar(300), expectedMethod === 1 ? 'Confirmed cash collection' : 'Verified online collection')
      .query(`INSERT INTO transactions.ShopLedgerEntries (OrderId, PaymentId, EntryType, PaymentMethod, Direction, Amount, Description)
        VALUES (@OrderId, @PaymentId, @EntryType, @PaymentMethod, @Direction, @Amount, @Description)`);

    await transaction.commit();
    return getPayment(paymentId);
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    throw error;
  }
}

export async function refundPayment(paymentId) {
  const pool = await getDatabasePool();
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const result = await new sql.Request(transaction).input('PaymentId', sql.UniqueIdentifier, paymentId)
      .query(`SELECT PaymentId, OrderId, CustomerId, Amount, PaymentMethod, PaymentStatus
        FROM transactions.Payments WITH (UPDLOCK, HOLDLOCK) WHERE PaymentId = @PaymentId`);
    const payment = result.recordset[0];
    if (!payment) throw httpError(404, 'Payment not found.');
    if (Number(payment.PaymentStatus) === 4) {
      await transaction.commit();
      return getPayment(paymentId);
    }
    if (Number(payment.PaymentStatus) !== 2) throw httpError(409, 'Only successful payments can be refunded.');

    await new sql.Request(transaction).input('PaymentId', sql.UniqueIdentifier, paymentId)
      .query('UPDATE transactions.Payments SET PaymentStatus = 4 WHERE PaymentId = @PaymentId');
    const priorCredit = await new sql.Request(transaction).input('PaymentId', sql.UniqueIdentifier, paymentId)
      .query(`SELECT COALESCE(SUM(Credit), 0) AS Credited FROM transactions.CustomerLedgerEntries
        WHERE PaymentId = @PaymentId AND EntryType = ${ledgerType.paymentReceived}`);
    const reversedDebtCents = amountToCents(priorCredit.recordset[0].Credited);
    if (reversedDebtCents > 0) {
      await new sql.Request(transaction)
        .input('CustomerId', sql.Int, payment.CustomerId)
        .input('OrderId', sql.UniqueIdentifier, payment.OrderId)
        .input('PaymentId', sql.UniqueIdentifier, paymentId)
        .input('EntryType', sql.Int, ledgerType.refund)
        .input('Debit', sql.Decimal(18, 2), centsToAmount(reversedDebtCents))
        .input('Description', sql.NVarChar(300), 'Reversal of customer credit for refunded payment')
        .query(`INSERT INTO transactions.CustomerLedgerEntries (CustomerId, OrderId, PaymentId, EntryType, Debit, Credit, Description)
          VALUES (@CustomerId, @OrderId, @PaymentId, @EntryType, @Debit, 0, @Description)`);
    }
    await new sql.Request(transaction)
      .input('OrderId', sql.UniqueIdentifier, payment.OrderId)
      .input('PaymentId', sql.UniqueIdentifier, paymentId)
      .input('EntryType', sql.Int, shopEntryType.refund)
      .input('PaymentMethod', sql.Int, Number(payment.PaymentMethod))
      .input('Direction', sql.Int, direction.outflow)
      .input('Amount', sql.Decimal(18, 2), Number(payment.Amount))
      .input('Description', sql.NVarChar(300), 'Refund of confirmed payment')
      .query(`INSERT INTO transactions.ShopLedgerEntries (OrderId, PaymentId, EntryType, PaymentMethod, Direction, Amount, Description)
        VALUES (@OrderId, @PaymentId, @EntryType, @PaymentMethod, @Direction, @Amount, @Description)`);
    await transaction.commit();
    return getPayment(paymentId);
  } catch (error) {
    await rollbackDatabaseTransaction(transaction);
    throw error;
  }
}

export async function getCustomerBalance(customerId) {
  const pool = await getDatabasePool();
  const result = await pool.request().input('CustomerId', sql.Int, customerId)
    .query(`SELECT COALESCE(SUM(Debit), 0) AS TotalDebit,
      COALESCE(SUM(Credit), 0) AS TotalCredit,
      COALESCE(SUM(Debit - Credit), 0) AS Outstanding
      FROM transactions.CustomerLedgerEntries WHERE CustomerId = @CustomerId`);
  const row = result.recordset[0];
  return { customerId, totalDebit: Number(row.TotalDebit), totalCredit: Number(row.TotalCredit), outstanding: Number(row.Outstanding) };
}

export async function listTransactions({ actor, filters }) {
  const pool = await getDatabasePool();
  const request = pool.request()
    .input('CustomerId', sql.Int, actor.role === 'Admin' ? (filters.customerId ?? null) : actor.userId)
    .input('StartDate', sql.DateTime2, filters.startDate ? new Date(filters.startDate) : null)
    .input('EndDate', sql.DateTime2, filters.endDate ? new Date(filters.endDate) : null)
    .input('PaymentMethod', sql.Int, filters.paymentMethod === undefined ? null : resolvePaymentMethod(filters.paymentMethod).value)
    .input('PaymentStatus', sql.Int, filters.paymentStatus ?? null)
    .input('TransactionType', sql.Int, filters.transactionType ?? null)
    .input('Offset', sql.Int, (filters.page - 1) * filters.pageSize)
    .input('PageSize', sql.Int, filters.pageSize);
  const allTransactions = `
    SELECT CONVERT(NVARCHAR(36), cle.LedgerEntryId) AS TransactionId,
      cle.CustomerId, cle.OrderId, cle.PaymentId, cle.EntryType AS TransactionType,
      cle.Debit, cle.Credit, CAST(NULL AS DECIMAL(18,2)) AS Amount, cle.Description,
      cle.CreatedAt, p.PaymentMethod, p.PaymentStatus
    FROM transactions.CustomerLedgerEntries AS cle
    LEFT JOIN transactions.Payments AS p ON p.PaymentId = cle.PaymentId
    WHERE cle.EntryType IN (${ledgerType.creditSale}, ${ledgerType.adjustment})
    UNION ALL
    SELECT CONVERT(NVARCHAR(36), p.PaymentId), p.CustomerId, p.OrderId, p.PaymentId,
      CASE WHEN p.PaymentStatus = 4 THEN ${ledgerType.refund} ELSE ${ledgerType.paymentReceived} END,
      CAST(0 AS DECIMAL(18,2)), CAST(0 AS DECIMAL(18,2)), p.Amount,
      CASE WHEN p.PaymentStatus = 4 THEN N'Refunded payment' ELSE N'Payment' END,
      p.CreatedAt, p.PaymentMethod, p.PaymentStatus
    FROM transactions.Payments AS p`;
  const filterSql = `(@CustomerId IS NULL OR CustomerId = @CustomerId)
    AND (@StartDate IS NULL OR CreatedAt >= @StartDate)
    AND (@EndDate IS NULL OR CreatedAt < DATEADD(day, 1, @EndDate))
    AND (@PaymentMethod IS NULL OR PaymentMethod = @PaymentMethod)
    AND (@PaymentStatus IS NULL OR PaymentStatus = @PaymentStatus)
    AND (@TransactionType IS NULL OR TransactionType = @TransactionType)`;
  const query = `WITH AllTransactions AS (${allTransactions})
    SELECT * FROM AllTransactions WHERE ${filterSql}
    ORDER BY CreatedAt DESC OFFSET @Offset ROWS FETCH NEXT @PageSize ROWS ONLY;
    WITH AllTransactions AS (${allTransactions})
    SELECT COUNT_BIG(1) AS Total FROM AllTransactions WHERE ${filterSql};`;
  const result = await request.query(query);
  return {
    items: result.recordsets[0].map((row) => ({
      transactionId: row.TransactionId,
      customerId: row.CustomerId,
      orderId: row.OrderId,
      paymentId: row.PaymentId,
      transactionType: Number(row.TransactionType),
      debit: Number(row.Debit),
      credit: Number(row.Credit),
      amount: row.Amount === null ? null : Number(row.Amount),
      description: row.Description,
      createdAt: row.CreatedAt,
      paymentMethod: row.PaymentMethod === null ? null : Number(row.PaymentMethod) === 1 ? 'Cash' : 'Online',
      paymentStatus: row.PaymentStatus === null ? null : paymentStatuses.get(Number(row.PaymentStatus)),
    })),
    total: Number(result.recordsets[1][0].Total),
  };
}

export async function getDashboardSummary(filters) {
  const pool = await getDatabasePool();
  const request = pool.request()
    .input('StartDate', sql.DateTime2, filters.startDate ? new Date(filters.startDate) : null)
    .input('EndDate', sql.DateTime2, filters.endDate ? new Date(filters.endDate) : null);
  const result = await request.query(`
    SELECT COALESCE(SUM(TotalAmount), 0) AS TotalSales
      FROM transactions.Orders WHERE [Status] = 1
        AND (@StartDate IS NULL OR CreatedAt >= @StartDate)
        AND (@EndDate IS NULL OR CreatedAt < DATEADD(day, 1, @EndDate));
    SELECT COALESCE(SUM(CASE
        WHEN PaymentMethod = 1 AND EntryType = ${shopEntryType.cashInflow} AND Direction = ${direction.inflow} THEN Amount
        WHEN PaymentMethod = 1 AND EntryType = ${shopEntryType.refund} AND Direction = ${direction.outflow} THEN -Amount
        ELSE 0 END), 0) AS CashCollected,
      COALESCE(SUM(CASE
        WHEN PaymentMethod = 2 AND EntryType = ${shopEntryType.onlineInflow} AND Direction = ${direction.inflow} THEN Amount
        WHEN PaymentMethod = 2 AND EntryType = ${shopEntryType.refund} AND Direction = ${direction.outflow} THEN -Amount
        ELSE 0 END), 0) AS OnlineCollected,
      COALESCE(SUM(CASE WHEN EntryType = ${shopEntryType.refund} AND Direction = ${direction.outflow} THEN Amount ELSE 0 END), 0) AS RefundTotal
      FROM transactions.ShopLedgerEntries
      WHERE (@StartDate IS NULL OR CreatedAt >= @StartDate)
        AND (@EndDate IS NULL OR CreatedAt < DATEADD(day, 1, @EndDate));
    SELECT COALESCE(SUM(CASE WHEN EntryType = ${ledgerType.creditSale} THEN Debit ELSE 0 END), 0) AS CreditGiven,
      COALESCE(SUM(CASE WHEN EntryType = ${ledgerType.paymentReceived} THEN Credit
        WHEN EntryType = ${ledgerType.refund} THEN -Debit ELSE 0 END), 0) AS CreditCollected,
      (SELECT COALESCE(SUM(Debit - Credit), 0)
        FROM transactions.CustomerLedgerEntries) AS OutstandingCustomerCredit
      FROM transactions.CustomerLedgerEntries
      WHERE (@StartDate IS NULL OR CreatedAt >= @StartDate)
        AND (@EndDate IS NULL OR CreatedAt < DATEADD(day, 1, @EndDate));
  `);
  const sales = result.recordsets[0][0];
  const collections = result.recordsets[1][0];
  const credit = result.recordsets[2][0];
  return {
    totalSales: Number(sales.TotalSales),
    cashCollected: Number(collections.CashCollected),
    onlineCollected: Number(collections.OnlineCollected),
    creditGiven: Number(credit.CreditGiven),
    creditCollected: Number(credit.CreditCollected),
    outstandingCustomerCredit: Number(credit.OutstandingCustomerCredit),
    refundTotal: Number(collections.RefundTotal),
  };
}

export async function createCustomerAdjustment(customerId, input, actorUserId) {
  const pool = await getDatabasePool();
  const debit = input.direction === 'Debit' ? input.amount : 0;
  const credit = input.direction === 'Credit' ? input.amount : 0;
  const result = await pool.request()
    .input('CustomerId', sql.Int, customerId)
    .input('EntryType', sql.Int, ledgerType.adjustment)
    .input('Debit', sql.Decimal(18, 2), debit)
    .input('Credit', sql.Decimal(18, 2), credit)
    .input('Description', sql.NVarChar(300), input.description)
    .input('CreatedByUserId', sql.Int, actorUserId)
    .query(`INSERT INTO transactions.CustomerLedgerEntries (CustomerId, EntryType, Debit, Credit, Description, CreatedByUserId)
      OUTPUT INSERTED.LedgerEntryId, INSERTED.CustomerId, INSERTED.EntryType, INSERTED.Debit, INSERTED.Credit, INSERTED.Description, INSERTED.CreatedAt
      VALUES (@CustomerId, @EntryType, @Debit, @Credit, @Description, @CreatedByUserId)`);
  return result.recordset[0];
}

export async function createShopLedgerEntry(input) {
  const pool = await getDatabasePool();
  const entryType = input.entryType === 'Expense' ? shopEntryType.expense : shopEntryType.adjustment;
  const paymentMethod = input.paymentMethod === undefined ? null : resolvePaymentMethod(input.paymentMethod).value;
  const result = await pool.request()
    .input('EntryType', sql.Int, entryType)
    .input('PaymentMethod', sql.Int, paymentMethod)
    .input('Direction', sql.Int, input.direction === 'Inflow' ? direction.inflow : direction.outflow)
    .input('Amount', sql.Decimal(18, 2), input.amount)
    .input('Description', sql.NVarChar(300), input.description)
    .query(`INSERT INTO transactions.ShopLedgerEntries (EntryType, PaymentMethod, Direction, Amount, Description)
      OUTPUT INSERTED.ShopLedgerEntryId, INSERTED.EntryType, INSERTED.PaymentMethod, INSERTED.Direction,
        INSERTED.Amount, INSERTED.Description, INSERTED.CreatedAt
      VALUES (@EntryType, @PaymentMethod, @Direction, @Amount, @Description)`);
  return result.recordset[0];
}

export function confirmCashPayment(paymentId, actorUserId) {
  return confirmPaymentCollection(paymentId, actorUserId, 1);
}

export function confirmVerifiedOnlinePayment(paymentId, referenceNumber) {
  return confirmPaymentCollection(paymentId, null, 2, referenceNumber);
}

export async function processOnlinePaymentCallback(input) {
  const pool = await getDatabasePool();
  const paymentResult = await pool.request().input('PaymentId', sql.UniqueIdentifier, input.paymentId)
    .query('SELECT PaymentId, Amount, PaymentMethod, PaymentStatus FROM transactions.Payments WHERE PaymentId = @PaymentId');
  const payment = paymentResult.recordset[0];
  if (!payment) throw httpError(404, 'Payment not found.');
  if (Number(payment.PaymentMethod) !== 2) throw httpError(409, 'Payment is not an online payment.');
  if (amountToCents(payment.Amount) !== amountToCents(input.amount)) throw httpError(409, 'Callback amount does not match the recorded payment.');
  if (Number(payment.PaymentStatus) === 2 && input.status === 'Successful') return getPayment(input.paymentId);
  if (Number(payment.PaymentStatus) === 3 && input.status === 'Failed') return getPayment(input.paymentId);
  if (Number(payment.PaymentStatus) !== 1) throw httpError(409, 'Only pending online payments can be verified.');

  if (input.status === 'Failed') {
    const transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
    try {
      const current = await new sql.Request(transaction).input('PaymentId', sql.UniqueIdentifier, input.paymentId)
        .query('SELECT PaymentStatus FROM transactions.Payments WITH (UPDLOCK, HOLDLOCK) WHERE PaymentId = @PaymentId');
      const currentStatus = Number(current.recordset[0]?.PaymentStatus);
      if (currentStatus === 3) {
        await transaction.commit();
        return getPayment(input.paymentId);
      }
      if (currentStatus !== 1) throw httpError(409, 'Only pending online payments can be marked failed.');
      await new sql.Request(transaction).input('PaymentId', sql.UniqueIdentifier, input.paymentId)
        .input('ReferenceNumber', sql.NVarChar(150), input.referenceNumber)
        .query('UPDATE transactions.Payments SET PaymentStatus = 3, ReferenceNumber = @ReferenceNumber WHERE PaymentId = @PaymentId AND PaymentStatus = 1');
      await transaction.commit();
    } catch (error) {
      await rollbackDatabaseTransaction(transaction);
      throw error;
    }
    return getPayment(input.paymentId);
  }
  return confirmPaymentCollection(input.paymentId, null, 2, input.referenceNumber);
}