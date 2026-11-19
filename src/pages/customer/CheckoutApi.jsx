import { useRef, useState } from 'react';
import { ArrowRight, Check, LockKeyhole } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { formatCurrency } from '../../services/currency.js';
import { createOrder, createPayment, verifyRazorpayPayment } from '../../services/orderService.js';

function makeKey() {
  return globalThis.crypto?.randomUUID?.() ?? `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const CHECKOUT_STORAGE_KEY = 'retailshop-checkout-keys';

function cartSignature(cart) {
  return JSON.stringify(cart
    .map((item) => ({ productId: Number(item.id), quantity: item.quantity }))
    .sort((left, right) => left.productId - right.productId));
}

function persistCheckoutKeys(keys) {
  try {
    window.localStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(keys));
  } catch (error) {
    console.error('Could not save checkout retry keys on this device.', error);
  }
}

function getCheckoutKeys(cart) {
  const signature = cartSignature(cart);
  try {
    const saved = JSON.parse(window.localStorage.getItem(CHECKOUT_STORAGE_KEY) ?? 'null');
    if (saved?.signature === signature && saved.orderKey && saved.paymentKeys?.Cash && saved.paymentKeys?.Online) {
      return {
        ...saved,
        selectedMethod: ['Online', 'UPI'].includes(saved.selectedMethod) ? saved.selectedMethod : 'Cash',
        onlineStarted: saved.onlineStarted === true,
      };
    }
  } catch (error) {
    console.error('Could not restore checkout retry keys.', error);
  }
  const keys = {
    signature,
    orderKey: makeKey(),
    paymentKeys: { Cash: makeKey(), Online: makeKey() },
    selectedMethod: 'Cash',
    onlineStarted: false,
  };
  persistCheckoutKeys(keys);
  return keys;
}

function getPaymentKey(keys, method) {
  return keys.paymentKeys[method === 'Cash' ? 'Cash' : 'Online'];
}

function clearCheckoutKeys(keys) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CHECKOUT_STORAGE_KEY) ?? 'null');
    if (saved?.signature === keys.signature) window.localStorage.removeItem(CHECKOUT_STORAGE_KEY);
  } catch (error) {
    console.error('Could not clear completed checkout retry keys.', error);
  }
}

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else {
        script.remove();
        reject(new Error('Razorpay checkout did not initialize.'));
      }
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load Razorpay checkout. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
}

function openRazorpayCheckout(payment, verify, paymentMethod) {
  return loadRazorpayCheckout().then((Razorpay) => new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: payment.gateway.keyId,
      order_id: payment.gateway.orderId,
      amount: payment.gateway.amount,
      currency: payment.gateway.currency,
      ...(paymentMethod === 'UPI' ? {
        method: {
          upi: true,
          card: false,
          netbanking: false,
          wallet: false,
          emi: false,
          paylater: false,
        },
      } : {}),
      name: 'RetailShop',
      description: 'RetailShop order payment',
      handler: async (response) => {
        try {
          resolve(await verify(response));
        } catch (error) {
          reject(error);
        }
      },
      modal: {
        ondismiss: () => reject(new Error('Payment was not completed. Your basket is unchanged.')),
      },
    });
    checkout.on('payment.failed', (event) => {
      reject(new Error(event.error?.description || 'Razorpay could not complete the payment.'));
    });
    checkout.open();
  }));
}

export default function CheckoutApi({ cart, clearCart }) {
  const { t } = useLocale();
  const checkoutKeys = useRef(null);
  if (!checkoutKeys.current) checkoutKeys.current = getCheckoutKeys(cart);
  const [paymentMethod, setPaymentMethod] = useState(checkoutKeys.current.selectedMethod);
  const [order, setOrder] = useState(null);
  const [payment, setPayment] = useState(null);
  const [paymentLocked, setPaymentLocked] = useState(checkoutKeys.current.onlineStarted);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const orderKey = useRef(checkoutKeys.current.orderKey);
  const paymentKey = useRef(getPaymentKey(checkoutKeys.current, paymentMethod));

  async function submitOrder(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const savedOrder = order ?? await createOrder({
        items: cart.map((item) => ({ productId: Number(item.id), quantity: item.quantity })),
      }, orderKey.current);
      setOrder(savedOrder);
      const savedPayment = await createPayment(savedOrder.orderId, {
        amount: savedOrder.totalAmount,
        paymentMethod,
      }, paymentKey.current);
      if (paymentMethod !== 'Cash') {
        if (savedPayment.paymentStatus === 'Successful') {
          setPayment(savedPayment);
        } else {
          if (!savedPayment.gateway) throw new Error('Razorpay checkout details were not returned by the server.');
          checkoutKeys.current.onlineStarted = true;
          persistCheckoutKeys(checkoutKeys.current);
          setPaymentLocked(true);
          const verifiedPayment = await openRazorpayCheckout(
            savedPayment,
            (response) => verifyRazorpayPayment(savedPayment.paymentId, response),
            paymentMethod,
          );
          setPayment(verifiedPayment);
        }
      } else {
        setPayment(savedPayment);
      }
      clearCart();
      clearCheckoutKeys(checkoutKeys.current);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (payment) return <section className="checkout-success">
    <span className="success-mark"><Check size={27} /></span>
    <span className="eyebrow">{t('ORDER RECEIVED')}</span>
    <h1>{payment.paymentStatus === 'Successful' ? t('Payment received and order confirmed.') : t('Your order is pending confirmation.')}</h1>
    <p>{t('Order #{id} has been recorded. Payment status: {status}.', { id: order.orderId, status: payment.paymentStatus })}</p>
    <Link className="button button-dark" to="/orders">{t('View your orders')} <ArrowRight size={16} /></Link>
  </section>;

  const estimatedSubtotal = cart.reduce((total, item) => total + Number(item.price) * item.quantity, 0);
  const estimatedDelivery = estimatedSubtotal >= 45 ? 0 : 4.95;
  const estimatedTotal = order?.totalAmount ?? estimatedSubtotal + estimatedDelivery;
  const deliveryAmount = order?.shippingAmount ?? estimatedDelivery;
  return <section className="checkout-page">
    <div className="catalog-heading">
      <div><span className="eyebrow">{t('ALMOST THERE')}</span><h1>{t('Checkout')}</h1><p>{t('One last step until the good stuff arrives.')}</p></div>
      <span className="secure-note"><LockKeyhole size={15} /> {t('Secure checkout')}</span>
    </div>
    {cart.length ? <form className="checkout-layout" onSubmit={submitOrder}>
      <div className="checkout-fields">
        <section className="panel checkout-panel">
          <div className="form-section-title"><span>01</span><div><h2>{t('Order items')}</h2><p>{t('Prices and available stock are checked by the server.')}</p></div></div>
          <div className="checkout-items">{cart.map((item) => <div className="checkout-item" key={item.id}><span>{t(item.name)} × {item.quantity}</span><strong>{formatCurrency(Number(item.price) * item.quantity)}</strong></div>)}</div>
        </section>
        <section className="panel checkout-panel">
          <div className="form-section-title"><span>02</span><div><h2>{t('Payment')}</h2><p>{t('Choose how you plan to pay.')}</p></div></div>
          <label className="field">{t('Payment method')}<select value={paymentMethod} disabled={paymentLocked} onChange={(event) => { const nextMethod = event.target.value; paymentKey.current = getPaymentKey(checkoutKeys.current, nextMethod); checkoutKeys.current.selectedMethod = nextMethod; persistCheckoutKeys(checkoutKeys.current); setPaymentMethod(nextMethod); }}><option value="Cash">{t('Cash')}</option><option value="Online">{t('Razorpay (all available methods)')}</option><option value="UPI">{t('UPI')}</option></select></label>
          <p className="form-hint">{paymentMethod === 'Cash' ? t('Cash payments require admin confirmation.') : t('Payments are securely processed by Razorpay and confirmed by the server.')}</p>
        </section>
        {error && <div className="form-error" role="alert">{error}</div>}
      </div>
      <aside className="panel checkout-summary">
        <h2>{t('Order summary')}</h2>
        <div className="summary-line"><span>{t('Items')}</span><span>{cart.reduce((sum, item) => sum + item.quantity, 0)}</span></div>
        <div className="summary-line"><span>{t('Delivery')}</span><span>{deliveryAmount === 0 ? t('On us') : formatCurrency(deliveryAmount)}</span></div>
        <div className="summary-total"><span>{t('Estimated total')}</span><strong>{formatCurrency(estimatedTotal)}</strong></div>
        <button className="button button-dark checkout-button" type="submit" disabled={submitting}>{submitting ? t(paymentMethod === 'Cash' ? 'Placing order...' : 'Opening secure checkout...') : t(paymentMethod === 'Cash' ? 'Place order' : paymentMethod === 'UPI' ? 'Continue to UPI' : 'Continue to Razorpay')} <ArrowRight size={16} /></button>
      </aside>
    </form> : <section className="panel checkout-panel"><p>{t('Your basket is empty.')}</p><Link className="button button-dark" to="/shop">{t('Continue shopping')}</Link></section>}
  </section>;
}