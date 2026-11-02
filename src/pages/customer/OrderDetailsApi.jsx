import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { getOrder } from '../../services/orderService.js';

export default function OrderDetailsApi() {
  const { t } = useLocale();
  const { id } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getOrder(id, { signal: controller.signal })
      .then(setOrder)
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [id]);

  const returnPath = location.pathname.startsWith('/admin/') ? '/admin/orders' : '/orders';
  return <section className="catalog-page"><div className="catalog-heading"><div><span className="eyebrow">{t('ORDER DETAILS')}</span><h1>{t('Order #{id}', { id })}</h1></div></div><ApiFeedback loading={loading} error={error} loadingLabel={t('Loading order...')} errorLabel={t('Could not load order:')} />{order && <section className="panel data-panel"><p>{t('Status')}: {t(order.status)}</p><p>{t('Placed')}: {new Date(order.orderDate).toLocaleString()}</p><div className="table-scroll"><table><thead><tr><th>{t('Product')}</th><th>{t('Quantity')}</th><th>{t('Unit price')}</th><th>{t('Total')}</th></tr></thead><tbody>{order.items.map((item) => <tr key={item.orderItemId}><td>{item.productName}</td><td>{item.quantity}</td><td>${Number(item.unitPrice).toFixed(2)}</td><td>${Number(item.lineTotal).toFixed(2)}</td></tr>)}</tbody></table></div><strong>{t('Order total')}: ${Number(order.totalAmount).toFixed(2)}</strong></section>}<Link className="text-link" to={returnPath}>{t('Back to orders')}</Link></section>;
}