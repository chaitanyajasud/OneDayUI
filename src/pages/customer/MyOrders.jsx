import { ArrowRight, PackageCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';

const orders = [
  { id: 'RS-20841', date: 'October 15, 2026', status: 'On its way', total: '₹86.40', items: '8 items' },
  { id: 'RS-20619', date: 'October 09, 2026', status: 'Delivered', total: '₹42.75', items: '4 items' },
];

export default function MyOrders() {
  const { t } = useLocale();
  return <section className="catalog-page">
    <div className="catalog-heading"><div>
      <span className="eyebrow">{t('YOUR MARKET HISTORY')}
        </span><h1>{t('My orders')}</h1>
        <p>{t('Every good thing you’ve brought home.')}</p>
        </div>
        </div>
        <div className="customer-orders">{orders.map((order) => <article className="panel customer-order" key={order.id}><div className="order-icon"><PackageCheck size={21} /></div><div className="customer-order-main">
          <span className="eyebrow">{t('ORDER #{id}', { id: order.id })}</span>
          <h2>{t(order.date)}</h2>
          <p>{t('{items} · {status}', { items: t(order.items), status: t(order.status) })}
            </p></div><strong>{order.total}</strong>
            <button className="icon-button small-icon" aria-label={t('View order {id}', { id: order.id })}><ArrowRight size={16} />
            </button></article>)}</div>
            <Link className="text-link order-shop-link" to="/shop">
            {t('Something tasty for next time?')} <ArrowRight size={15} />
            </Link></section>;


}
