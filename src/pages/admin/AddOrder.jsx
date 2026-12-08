import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, MessageCircle, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { formatCurrency } from '../../services/currency.js';
import {
  createOrder,
  createCashPayment,
} from '../../services/orderService.js';
import { listCategories, listProducts } from '../../services/productService.js';
import { listUsers } from '../../services/userService.js';
import { createWhatsAppLink } from '../../services/whatsapp.js';
import { PageHeading } from './AdminShared.jsx';
import './AddOrder.css';

function makeIdempotencyKey() {
  return globalThis.crypto?.randomUUID?.()
    ?? `admin-order-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizeCustomer(user) {
  const rawRole = user.role ?? user.Role;
  const roleNames = ['Admin', 'CSR', 'Customer'];
  const role = Number.isInteger(Number(rawRole)) && String(rawRole).trim() !== ''
    ? roleNames[Number(rawRole)]
    : ({
      admin: 'Admin',
      csr: 'CSR',
      customer: 'Customer',
      user: 'Customer',
    })[String(rawRole ?? '').trim().toLowerCase()] ?? rawRole;
  const status = Number(user.status ?? user.Status);
  if (role !== 'Customer' || status !== 1) return null;

  const firstName = user.firstName ?? user.FirstName ?? '';
  const lastName = user.lastName ?? user.LastName ?? '';
  const id = String(user.id ?? user.Id ?? '');
  if (!/^[1-9]\d*$/.test(id)) return null;
  return {
    id,
    name: [firstName, lastName].filter(Boolean).join(' '),
    email: user.email ?? user.Email ?? '',
    phoneNumber: user.phoneNumber ?? user.PhoneNumber ?? '',
  };
}

export default function AddOrder() {
  const { language, t } = useLocale();
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerMatches, setCustomerMatches] = useState([]);
  const [customerSearchOpen, setCustomerSearchOpen] = useState(false);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerError, setCustomerError] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [productQuery, setProductQuery] = useState('');
  const [productMatches, setProductMatches] = useState([]);
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [productLoading, setProductLoading] = useState(false);
  const [productError, setProductError] = useState('');
  const [categories, setCategories] = useState([]);
  const [selectedCategoryName, setSelectedCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [items, setItems] = useState([]);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [createdOrder, setCreatedOrder] = useState(null);
  const [createdOrderMode, setCreatedOrderMode] = useState(null);
  const [completion, setCompletion] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const customerPickerRef = useRef(null);
  const productPickerRef = useRef(null);
  const orderKeyRef = useRef(null);
  const paymentKeysRef = useRef(new Map());

  useEffect(() => {
    function closeSearchMenus(event) {
      if (!customerPickerRef.current?.contains(event.target)) setCustomerSearchOpen(false);
      if (!productPickerRef.current?.contains(event.target)) setProductSearchOpen(false);
    }

    document.addEventListener('pointerdown', closeSearchMenus);
    return () => document.removeEventListener('pointerdown', closeSearchMenus);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    listCategories({ signal: controller.signal })
      .then(setCategories)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setCategoryError(requestError.message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!customerSearchOpen || createdOrder) return undefined;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setCustomerLoading(true);
      setCustomerError('');
      listUsers({
        search: customerQuery.trim(),
        page: 1,
        pageSize: 8,
        role: 'Customer',
        status: 1,
        signal: controller.signal,
      })
        .then((result) => setCustomerMatches(result.items.map(normalizeCustomer).filter(Boolean)))
        .catch((requestError) => {
          if (requestError.name !== 'AbortError') setCustomerError(requestError.message);
        })
        .finally(() => {
          if (!controller.signal.aborted) setCustomerLoading(false);
        });
    }, 200);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [customerQuery, customerSearchOpen, createdOrder]);

  useEffect(() => {
    if (!productSearchOpen || createdOrder) return undefined;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setProductLoading(true);
      setProductError('');
      listProducts({
        search: productQuery.trim(),
        ...(selectedCategoryName ? { categoryName: selectedCategoryName } : {}),
        page: 1,
        pageSize: 8,
        signal: controller.signal,
      })
        .then(setProductMatches)
        .catch((requestError) => {
          if (requestError.name !== 'AbortError') setProductError(requestError.message);
        })
        .finally(() => {
          if (!controller.signal.aborted) setProductLoading(false);
        });
    }, 200);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [productQuery, productSearchOpen, selectedCategoryName, createdOrder]);

function addProduct(product) {
    setItems((current) => {
        const existing = current.find(
            (item) => item.product.id === product.id
        );

        if (existing) {
            if (existing.quantity >= product.inventory)
                return current;

            return current.map((item) =>
                item.product.id === product.id
                    ? { ...item, quantity: item.quantity + 1 }
                    : item
            );
        }

        if (current.length >= 100 || product.inventory < 1)
            return current;

        return [...current, { product, quantity: 1 }];
    });

    setProductSearchOpen(false);
    setProductMatches([]);
    setProductQuery('');
    setProductError('');
    setError('');
}

  function updateQuantity(productId, quantity) {
    const parsedQuantity = Number(quantity);
    setItems((current) => current.map((item) => item.product.id === productId
      ? { ...item, quantity: parsedQuantity }
      : item));
  }

  function removeProduct(productId) {
    setItems((current) => current.filter((item) => item.product.id !== productId));
  }

  function getOrderKey(payload) {
    const signature = JSON.stringify(payload);
    if (orderKeyRef.current?.signature !== signature) {
      orderKeyRef.current = { signature, key: makeIdempotencyKey() };
    }
    return orderKeyRef.current.key;
  }

  function getPaymentKey(orderId, method) {
    const key = `${orderId}:${method}`;
    if (!paymentKeysRef.current.has(key)) paymentKeysRef.current.set(key, makeIdempotencyKey());
    return paymentKeysRef.current.get(key);
  }

  async function submitOrder(event) {
    event.preventDefault();
    if (submitting || completion) return;
    setSubmitting(true);
    setError('');
    try {
      const mode = createdOrder ? createdOrderMode : paymentMode;
      if (mode !== 'Cash' && mode !== 'Credit') {
        throw new Error(t('Order entry: Online soon'));
      }
      let order = createdOrder;
      if (!order) {
        const payload = {
          customerId: Number(selectedCustomer?.id),
          creditSale: mode === 'Credit',
          items: items.map(({ product, quantity }) => ({
            productId: Number(product.id),
            quantity: Number(quantity),
          })),
        };
        order = await createOrder(payload, getOrderKey(payload));
        setCreatedOrder(order);
        setCreatedOrderMode(mode);
      }

      if (mode === 'Credit') {
        setCompletion({ order, mode, payment: null });
        return;
      }

      const payment = await createCashPayment(
        order.orderId,
        order.totalAmount,
        getPaymentKey(order.orderId, mode),
      );
      setCompletion({ order, mode, payment });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  function startAnotherOrder() {
    setCustomerQuery('');
    setCustomerMatches([]);
    setSelectedCustomer(null);
    setProductQuery('');
    setProductMatches([]);
    setProductSearchOpen(false);
    setCustomerSearchOpen(false);
    setSelectedCategoryName('');
    setItems([]);
    setPaymentMode('Cash');
    setCreatedOrder(null);
    setCreatedOrderMode(null);
    setCompletion(null);
    setError('');
    orderKeyRef.current = null;
    paymentKeysRef.current.clear();
  }

  const subtotal = items.reduce((total, item) => total + item.product.price * item.quantity, 0);
  const quantitiesValid = items.length > 0 && items.every(({ product, quantity }) =>
    Number.isSafeInteger(Number(product.id)) && Number(product.id) > 0
    && Number.isInteger(quantity) && quantity > 0 && quantity <= product.inventory);
  const canCreateOrder = Boolean(selectedCustomer) && quantitiesValid;
  const isLocked = Boolean(createdOrder);

  if (completion) {
    const message = completion.mode === 'Credit'
      ? 'Order entry: Credit recorded'
      : 'Order entry: Cash successful';
    const billSubtotal = completion.order.items.reduce((total, item) => total + item.lineTotal, 0);
    const receiptMessage = [
      t('Store brand name'),
      t('Order entry: Receipt title'),
      `${t('Order entry: Order ID')}: ${completion.order.orderId}`,
      `${t('Order entry: Bill date')}: ${new Date(completion.order.orderDate).toLocaleString(language === 'mr' ? 'mr-IN' : 'en-US')}`,
      `${t('Order entry: Bill customer')}: ${completion.order.customerName || selectedCustomer?.name || ''}`,
      '',
      ...completion.order.items.map((item) => `- ${item.productName} x ${item.quantity}: ${formatCurrency(item.lineTotal)}`),
      `${t('Order entry: Bill subtotal')}: ${formatCurrency(billSubtotal)}`,
      `${t('Order entry: Shipping')}: ${formatCurrency(completion.order.shippingAmount)}`,
      `${t('Order entry: Server total')}: ${formatCurrency(completion.order.totalAmount)}`,
      `${t('Order entry: Bill payment mode')}: ${t(`Order entry: ${completion.mode}`)}`,
      `${t('Order entry: Bill payment status')}: ${completion.mode === 'Credit' ? t('Order entry: Credit recorded') : t(completion.payment.paymentStatus)}`,
    ].join('\n');
    const whatsappUrl = createWhatsAppLink(selectedCustomer?.phoneNumber, receiptMessage);
    return (
      <section className="add-order-result panel">
        <div className="add-order-receipt">
          <div className="add-order-receipt-header">
            <CheckCircle2 size={30} aria-hidden="true" />
            <div>
              <p>{t('RetailShop operations')}</p>
              <h1>{t('Order entry: Receipt title')}</h1>
              <strong>{t(message)}</strong>
            </div>
          </div>
          <div className="add-order-receipt-meta">
            <p><span>{t('Order entry: Order ID')}</span><strong>{completion.order.orderId}</strong></p>
            <p><span>{t('Order entry: Bill date')}</span><strong>{new Date(completion.order.orderDate).toLocaleString(language === 'mr' ? 'mr-IN' : 'en-US')}</strong></p>
            <p><span>{t('Order entry: Created by')}</span><strong>{completion.order.createdByName || t('Order entry: Unknown creator')}</strong></p>
          </div>
          <section className="add-order-receipt-customer">
            <h2>{t('Order entry: Bill customer')}</h2>
            <strong>{completion.order.customerName || selectedCustomer?.name}</strong>
            {selectedCustomer?.email && <span>{t('Order entry: Email')}: {selectedCustomer.email}</span>}
            {selectedCustomer?.phoneNumber && <span>{t('Order entry: Phone')}: {selectedCustomer.phoneNumber}</span>}
            <small>{t('Order entry: Customer ID')}: {completion.order.customerId}</small>
          </section>
          <div className="table-scroll">
            <table className="add-order-receipt-table">
              <thead>
                <tr>
                  <th>{t('Order entry: Item')}</th>
                  <th>{t('Order entry: Price')}</th>
                  <th>{t('Order entry: Quantity')}</th>
                  <th>{t('Order entry: Line total')}</th>
                </tr>
              </thead>
              <tbody>
                {completion.order.items.map((item) => (
                  <tr key={item.orderItemId}>
                    <td>{item.productName}</td>
                    <td>{formatCurrency(item.unitPrice)}</td>
                    <td>{item.quantity}</td>
                    <td>{formatCurrency(item.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="add-order-receipt-totals">
            <p><span>{t('Order entry: Bill subtotal')}</span><strong>{formatCurrency(billSubtotal)}</strong></p>
            <p><span>{t('Order entry: Shipping')}</span><strong>{formatCurrency(completion.order.shippingAmount)}</strong></p>
            <p className="add-order-receipt-grand-total"><span>{t('Order entry: Server total')}</span><strong>{formatCurrency(completion.order.totalAmount)}</strong></p>
          </div>
          <div className="add-order-receipt-payment">
            <p><span>{t('Order entry: Bill payment mode')}</span><strong>{t(`Order entry: ${completion.mode}`)}</strong></p>
            <p><span>{t('Order entry: Bill payment status')}</span><strong>{completion.mode === 'Credit' ? t('Order entry: Credit recorded') : t(completion.payment.paymentStatus)}</strong></p>
            {completion.payment?.referenceNumber && (
              <p><span>{t('Order entry: Bill payment reference')}</span><strong>{completion.payment.referenceNumber}</strong></p>
            )}
          </div>
        </div>
        <div className="add-order-result-actions">
          {whatsappUrl ? (
            <a className="button button-outline" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={16} /> {t('Order entry: Open WhatsApp')}
            </a>
          ) : (
            <button
              className="button button-outline"
              type="button"
              disabled
              title={t('Order entry: WhatsApp phone unavailable')}
            >
              <MessageCircle size={16} /> {t('Order entry: Open WhatsApp')}
            </button>
          )}
          <button className="button button-outline" type="button" onClick={() => window.print()}>
            <Printer size={16} /> {t('Order entry: Print bill')}
          </button>
          <Link className="button button-outline" to="/admin/orders">
            {t('Order entry: View orders')}
          </Link>
          <button className="button button-dark" type="button" onClick={startAnotherOrder}>
            {t('Order entry: Start another')}
          </button>
          {!whatsappUrl && (
            <span className="add-order-whatsapp-hint">{t('Order entry: WhatsApp phone unavailable')}</span>
          )}
          {whatsappUrl && (
            <span className="add-order-whatsapp-hint">{t('Order entry: WhatsApp send instructions')}</span>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="add-order-page">
      <PageHeading
        title="Order entry: Title"
        description="Order entry: Description"
      />
      <form className="add-order-layout" onSubmit={submitOrder}>
        <div className="add-order-main">
          <section className="panel add-order-panel">
            <div className="form-section-title">
              <span>01</span>
              <div>
                <h2>{t('Order entry: Customer')}</h2>
                <p>{t('Order entry: Customer help')}</p>
              </div>
            </div>
            <div className="add-order-picker" ref={customerPickerRef}>
              <label className="field" htmlFor="order-customer-search">
                {t('Order entry: Search customers')}
                <span className="add-order-search-input">
                  <Search size={16} aria-hidden="true" />
                  <input
                    id="order-customer-search"
                    type="search"
                    role="combobox"
                    aria-expanded={customerSearchOpen}
                    aria-controls="order-customer-options"
                    aria-autocomplete="list"
                    autoComplete="off"
                    disabled={isLocked}
                    value={customerQuery}
                    placeholder={t('Order entry: Customer placeholder')}
                    onFocus={() => setCustomerSearchOpen(true)}
                    onChange={(event) => {
                      setSelectedCustomer(null);
                      setCustomerQuery(event.target.value);
                      setCustomerSearchOpen(true);
                    }}
                  />
                </span>
              </label>
              {customerSearchOpen && !isLocked && (
                <div className="add-order-options" id="order-customer-options" role="listbox">
                  {customerLoading && <p>{t('Order entry: Searching customers')}</p>}
                  {!customerLoading && customerError && <p className="form-error">{customerError}</p>}
                  {!customerLoading && !customerError && customerMatches.length === 0 && (
                    <p>{t('Order entry: No customers')}</p>
                  )}
                  {!customerLoading && customerMatches.map((customer) => (
                    <button
                      className="add-order-option"
                      type="button"
                      role="option"
                      aria-selected={selectedCustomer?.id === customer.id}
                      key={customer.id}
                      onClick={() => {
                        setSelectedCustomer(customer);
                        setCustomerQuery(customer.name);
                        setCustomerSearchOpen(false);
                        setCustomerMatches([]);
                      }}
                    >
                      <span>
                        <strong>{customer.name}</strong>
                        <small>{customer.email || customer.phoneNumber}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {selectedCustomer && (
                <p className="add-order-hint">
                  {t('Order entry: Selected customer', { name: selectedCustomer.name })}
                </p>
              )}
              <p className="add-customer-link"> new customer?
                 </p>
                <Link
                    className="button button-outline"
                    to="/admin/users/new"
                >
                 {t('Order entry: Add customer')}
                </Link>
             
            </div>
          </section>

          <section className="panel add-order-panel">
            <div className="form-section-title">
              <span>02</span>
              <div>
                <h2>{t('Order entry: Products')}</h2>
                <p>{t('Order entry: Product help')}</p>
              </div>
            </div>
            <div className="add-order-picker" ref={productPickerRef}>
              <label className="field">
                {t('Category')}
                <select
                  value={selectedCategoryName}
                  disabled={isLocked}
                  onChange={(event) => {
                    setSelectedCategoryName(event.target.value);
                    setProductMatches([]);
                    setProductError('');
                    setProductSearchOpen(true);
                  }}
                >
                  <option value="">{t('All categories')}</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.name}>{t(category.name)}</option>
                  ))}
                </select>
              </label>
              {categoryError && <p className="form-error" role="alert">{categoryError}</p>}
              <label className="field" htmlFor="order-product-search">
                {t('Order entry: Search products')}
                <span className="add-order-search-input">
                  <Search size={16} aria-hidden="true" />
                  <input
                    id="order-product-search"
                    type="search"
                    role="combobox"
                    aria-expanded={productSearchOpen}
                    aria-controls="order-product-options"
                    aria-autocomplete="list"
                    autoComplete="off"
                    disabled={isLocked}
                    value={productQuery}
                    placeholder={t('Order entry: Product placeholder')}
                    onFocus={() => setProductSearchOpen(true)}
                    onChange={(event) => {
                      setProductQuery(event.target.value);
                      setProductSearchOpen(true);
                    }}
                  />
                </span>
              </label>
              {productSearchOpen && !isLocked && (
                <div className="add-order-options" id="order-product-options" role="listbox">
                  {productLoading && <p>{t('Order entry: Searching products')}</p>}
                  {!productLoading && productError && <p className="form-error">{productError}</p>}
                  {!productLoading && !productError && productMatches.length === 0 && (
                    <p>{t('Order entry: No products')}</p>
                  )}
                  {!productLoading && productMatches.map((product) => {
                    const selectedItem = items.find((item) => item.product.id === product.id);
                    const soldOut = product.inventory < 1;
                    const atStockLimit = selectedItem?.quantity >= product.inventory;
                    return (
                      <button
                        className="add-order-option"
                        type="button"
                        role="option"
                        aria-selected={Boolean(selectedItem)}
                        key={product.id}
                        disabled={soldOut || atStockLimit || items.length >= 100}
                        onClick={() => addProduct(product)}
                      >
                        <span>
                          <strong>{product.name}</strong>
                          <small>{t('Order entry: Available stock', { count: product.inventory })}</small>
                        </span>
                        <b>{formatCurrency(product.price)}</b>
                        <Plus size={16} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {items.length > 0 ? (
              <div className="add-order-lines">
                <div className="add-order-line add-order-line-heading">
                  <span>{t('Order entry: Item')}</span>
                  <span>{t('Order entry: Price')}</span>
                  <span>{t('Order entry: Quantity')}</span>
                  <span>{t('Order entry: Line total')}</span>
                  <span aria-hidden="true" />
                </div>
                {items.map(({ product, quantity }) => (
                  <div className="add-order-line" key={product.id}>
                    <span className="add-order-item-name">
                      <strong>{product.name}</strong>
                      <small>{t('Order entry: Available stock', { count: product.inventory })}</small>
                    </span>
                    <span>{formatCurrency(product.price)}</span>
                    <label className="field add-order-quantity">
                      <span className="visually-hidden">{t('Order entry: Quantity')}</span>
                      <input
                        type="number"
                        min="1"
                        max={product.inventory}
                        step="1"
                        value={quantity}
                        disabled={isLocked}
                        onChange={(event) => updateQuantity(product.id, Number(event.target.value))}
                      />
                    </label>
                    <strong>{formatCurrency(product.price * quantity)}</strong>
                    <button
                      className="icon-button small-icon"
                      type="button"
                      disabled={isLocked}
                      aria-label={t('Order entry: Remove item', { product: product.name })}
                      onClick={() => removeProduct(product.id)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="add-order-empty">{t('Order entry: Empty items')}</p>
            )}
          </section>
        </div>

        <aside className="panel add-order-summary">
          <div className="form-section-title">
            <span>03</span>
            <div>
              <h2>{t('Order entry: Payment')}</h2>
              <p>{t('Order entry: Payment help')}</p>
            </div>
          </div>
          <label className="field">
            {t('Order entry: Payment mode')}
            <select
              value={paymentMode}
              disabled={isLocked}
              onChange={(event) => setPaymentMode(event.target.value)}
            >
              <option value="Cash">{t('Order entry: Cash')}</option>
              <option value="Online" disabled>{t('Order entry: Online soon')}</option>
              <option value="UPI" disabled>{t('Order entry: UPI soon')}</option>
              <option value="Credit">{t('Order entry: Credit')}</option>
            </select>
          </label>
          <p className="add-order-hint">
            {paymentMode === 'Cash'
              ? t('Order entry: Cash help')
              : paymentMode === 'Credit'
                ? t('Order entry: Credit help')
                : t('Order entry: Online help')}
          </p>
          <div className="add-order-summary-row">
            <span>{t('Order entry: Items count')}</span>
            <span>{items.reduce((count, item) => count + item.quantity, 0)}</span>
          </div>
          <div className="add-order-summary-row">
            <span>{t('Order entry: Subtotal')}</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          {createdOrder && (
            <div className="add-order-summary-row">
              <span>{t('Order entry: Server total')}</span>
              <strong>{formatCurrency(createdOrder.totalAmount)}</strong>
            </div>
          )}
          <p className="add-order-hint">{t('Order entry: Server calculates')}</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button
            className="button button-dark add-order-submit"
            type="submit"
            disabled={submitting || completion !== null || (!createdOrder && !canCreateOrder)}
          >
            {submitting
              ? t('Order entry: Processing')
              : createdOrder
                ? t('Order entry: Retry payment')
                : t('Order entry: Place order')}
          </button>
        </aside>
      </form>
    </div>
  );
}
 