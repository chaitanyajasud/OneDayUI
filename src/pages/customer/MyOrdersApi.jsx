import { useEffect, useState } from 'react';
import { ArrowRight, PackageCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { listOrders } from '../../services/orderService.js';
import { formatCurrency } from '../../services/currency.js';

export default function MyOrdersApi() {
  const { t } = useLocale();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listOrders({ signal: controller.signal })
      .then(setOrders)
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [reloadKey]);

  return <section className="catalog-page">
    <div className="catalog-heading"><div><span className="eyebrow">{t('YOUR MARKET HISTORY')}</span><h1>{t('My orders')}</h1><p>{t('Every good thing you’ve brought home.')}</p></div></div>
    <ApiFeedback loading={loading} error={error} loadingLabel={t('Loading orders...')} errorLabel={t('Could not load orders:')} onRetry={() => setReloadKey((key) => key + 1)} />
    {!loading && !error && (orders.length ? <div className="customer-orders">{orders.map((order) => <article className="panel customer-order" key={order.orderId}>
      <div className="order-icon"><PackageCheck size={21} /></div>
      <div className="customer-order-main"><span className="eyebrow">{t('ORDER #{id}', { id: order.orderId })}</span><h2>{new Date(order.orderDate).toLocaleDateString()}</h2><p>{t('{items} · {status}', { items: t('{count} items', { count: order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0 }), status: t(order.status) })}</p></div>
      <strong>{formatCurrency(order.totalAmount)}</strong><Link className="icon-button small-icon" to={`/orders/${encodeURIComponent(order.orderId)}`} aria-label={t('View order {id}', { id: order.orderId })}><ArrowRight size={16} /></Link>
    </article>)}</div> : <p>{t('No orders yet.')}</p>)}
    <Link className="text-link order-shop-link" to="/shop">{t('Something tasty for next time?')} <ArrowRight size={15} /></Link>
  </section>;
}