import { useRef, useState } from 'react';
import { ArrowRight, Check, LockKeyhole } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { createOrder, createPayment } from '../../services/orderService.js';

function makeKey() {
  return globalThis.crypto?.randomUUID?.() ?? `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function CheckoutApi({ cart, clearCart }) {
  const { t } = useLocale();
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [order, setOrder] = useState(null);
  const [payment, setPayment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const orderKey = useRef(makeKey());
  const paymentKey = useRef(makeKey());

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
      setPayment(savedPayment);
      clearCart();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (payment) return <section className="checkout-success">
    <span className="success-mark"><Check size={27} /></span>
    <span className="eyebrow">{t('ORDER RECEIVED')}</span>
    <h1>{t('Your order is pending confirmation.')}</h1>
    <p>{t('Order #{id} has been recorded. Payment status: {status}.', { id: order.orderId, status: payment.paymentStatus })}</p>
    <Link className="button button-dark" to="/orders">{t('View your orders')} <ArrowRight size={16} /></Link>
  </section>;

  const estimatedTotal = cart.reduce((total, item) => total + Number(item.price) * item.quantity, 0);
  return <section className="checkout-page">
    <div className="catalog-heading">
      <div><span className="eyebrow">{t('ALMOST THERE')}</span><h1>{t('Checkout')}</h1><p>{t('One last step until the good stuff arrives.')}</p></div>
      <span className="secure-note"><LockKeyhole size={15} /> {t('Secure checkout')}</span>
    </div>
    {cart.length ? <form className="checkout-layout" onSubmit={submitOrder}>
      <div className="checkout-fields">
        <section className="panel checkout-panel">
          <div className="form-section-title"><span>01</span><div><h2>{t('Order items')}</h2><p>{t('Prices and available stock are checked by the server.')}</p></div></div>
          <div className="checkout-items">{cart.map((item) => <div className="checkout-item" key={item.id}><span>{t(item.name)} × {item.quantity}</span><strong>${(Number(item.price) * item.quantity).toFixed(2)}</strong></div>)}</div>
        </section>
        <section className="panel checkout-panel">
          <div className="form-section-title"><span>02</span><div><h2>{t('Payment')}</h2><p>{t('Choose how you plan to pay.')}</p></div></div>
          <label className="field">{t('Payment method')}<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="Cash">{t('Cash')}</option><option value="Online">{t('Online')}</option></select></label>
          <p className="form-hint">{t('Cash payments require admin confirmation. Online payments remain pending until a verified provider confirms them.')}</p>
        </section>
        {error && <div className="form-error" role="alert">{error}</div>}
      </div>
      <aside className="panel checkout-summary"><h2>{t('Order summary')}</h2><div className="summary-line"><span>{t('Items')}</span><span>{cart.reduce((sum, item) => sum + item.quantity, 0)}</span></div><div className="summary-total"><span>{t('Estimated total')}</span><strong>${estimatedTotal.toFixed(2)}</strong></div><button className="button button-dark checkout-button" type="submit" disabled={submitting}>{submitting ? t('Placing order...') : t('Place order')} <ArrowRight size={16} /></button></aside>
    </form> : <section className="panel checkout-panel"><p>{t('Your basket is empty.')}</p><Link className="button button-dark" to="/shop">{t('Continue shopping')}</Link></section>}
  </section>;
}