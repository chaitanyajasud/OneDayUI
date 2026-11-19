import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { listOrders } from '../../services/orderService.js';
import { formatCurrency } from '../../services/currency.js';
import { PageHeading, StatusBadge } from './AdminShared.jsx';

export default function OrderListApi() {
  const { t } = useLocale();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listOrders({ pageSize: 100, signal: controller.signal })
      .then(setOrders)
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [reloadKey]);

  return <>
    <PageHeading title="Orders" description="Orders and totals calculated by the server." />
    <ApiFeedback loading={loading} error={error} loadingLabel={t('Loading orders...')} errorLabel={t('Could not load orders:')} onRetry={() => setReloadKey((key) => key + 1)} />
    {!loading && !error && <section className="panel data-panel"><div className="table-scroll"><table><thead><tr><th>{t('Order')}</th><th>{t('Customer')}</th><th>{t('Date')}</th><th>{t('Items')}</th><th>{t('Total')}</th><th>{t('Status')}</th></tr></thead><tbody>
      {orders.map((order) => <tr key={order.orderId}><td><Link to={`/admin/orders/${encodeURIComponent(order.orderId)}`}>{order.orderId}</Link></td><td>{order.customerId}</td><td>{new Date(order.orderDate).toLocaleString()}</td><td>{order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0}</td><td className="table-strong">{formatCurrency(order.totalAmount)}</td><td><StatusBadge tone={order.status === 'Confirmed' ? 'good' : 'pending'}>{t(order.status)}</StatusBadge></td></tr>)}
      {!orders.length && <tr><td colSpan="6">{t('No orders found.')}</td></tr>}
    </tbody></table></div></section>}
  </>;
}