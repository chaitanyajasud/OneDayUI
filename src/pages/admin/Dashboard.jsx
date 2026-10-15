import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, DollarSign, ShoppingCart, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeading, StatCard, StatusBadge } from './AdminShared.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';

const orders = [
  ['#RS-20841', 'Maya Patel', 'Oct 15, 2026', '$86.40', 'Processing'],
  ['#RS-20840', 'Noah Williams', 'Oct 15, 2026', '$42.75', 'Ready for pickup'],
  ['#RS-20839', 'Sofia Chen', 'Oct 14, 2026', '$129.20', 'Delivered'],
  ['#RS-20838', 'Ethan Brooks', 'Oct 14, 2026', '$31.50', 'Delivered'],
];

export default function Dashboard() {
  const { t } = useLocale();
  return (
    <>
      <PageHeading eyebrow={t('WEDNESDAY, OCTOBER 15, 2026')} title={t('Good morning, {name}', { name: 'Jordan' })} description="Here’s what’s happening at your store today." action="View all orders" to="/admin/products" />
      <section className="stat-grid">
        <StatCard label="Total sales" value="$12,840" delta="12.8%" icon={DollarSign} />
        <StatCard label="Orders" value="284" delta="8.2%" icon={ShoppingCart} tone="coral" />
        <StatCard label="Active products" value="1,248" delta="4.6%" icon={Boxes} tone="blue" />
        <StatCard label="Customers" value="3,642" delta="16.3%" icon={UsersRound} tone="yellow" />
      </section>
      <section className="dashboard-panels">
        <article className="panel sales-panel"><div className="panel-heading"><div><span className="eyebrow">{t('PERFORMANCE')}</span><h2>{t('Sales overview')}</h2></div><select aria-label={t('Sales period')} defaultValue="7 days"><option value="7 days">{t('7 days')}</option><option value="30 days">{t('30 days')}</option><option value="12 months">{t('12 months')}</option></select></div><div className="sales-total"><strong>$12,840.50</strong><span><ArrowUpRight size={14} /> 12.8%</span></div><div className="chart-wrap"><div className="chart-y-labels"><span>$4k</span><span>$3k</span><span>$2k</span><span>$1k</span><span>$0</span></div><div className="chart-area"><div className="chart-gridlines"><i /><i /><i /><i /><i /></div><svg viewBox="0 0 640 190" preserveAspectRatio="none" role="img" aria-label={t('Sales trending up through the week')}><defs><linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#6a996b" stopOpacity=".25" /><stop offset="100%" stopColor="#6a996b" stopOpacity="0" /></linearGradient></defs><path d="M0,151 C32,139 45,146 73,128 S121,135 145,108 S192,118 218,93 S264,101 291,75 S337,89 364,69 S412,83 436,49 S482,68 509,43 S554,52 582,27 S617,38 640,14 V190 H0Z" fill="url(#salesFill)" /><path d="M0,151 C32,139 45,146 73,128 S121,135 145,108 S192,118 218,93 S264,101 291,75 S337,89 364,69 S412,83 436,49 S482,68 509,43 S554,52 582,27 S617,38 640,14" fill="none" stroke="#538556" strokeWidth="3" vectorEffect="non-scaling-stroke" /></svg><div className="chart-x-labels"><span>{t('Oct 9')}</span><span>{t('Oct 10')}</span><span>{t('Oct 11')}</span><span>{t('Oct 12')}</span><span>{t('Oct 13')}</span><span>{t('Oct 14')}</span><span>{t('Oct 15')}</span></div></div></div></article>
        <article className="panel inventory-panel"><div className="panel-heading"><div><span className="eyebrow">{t('NEEDS ATTENTION')}</span><h2>{t('Inventory watch')}</h2></div><Link className="text-link" to="/admin/products">{t('All products')} <ArrowRight size={14} /></Link></div><div className="inventory-list"><div><span className="inventory-dot coral-dot" /><span><b>{t('Organic blueberries')}</b><small>{t('Fresh produce')} · SKU 2048</small></span><strong>{t('{count} left', { count: 4 })}</strong></div><div><span className="inventory-dot yellow-dot" /><span><b>{t('Oat milk, original')}</b><small>{t('Dairy alternatives')} · SKU 1027</small></span><strong>{t('{count} left', { count: 8 })}</strong></div><div><span className="inventory-dot coral-dot" /><span><b>{t('Country sourdough')}</b><small>{t('Bakery')} · SKU 3011</small></span><strong>{t('{count} left', { count: 2 })}</strong></div></div><Link className="inventory-action" to="/admin/products">{t('Review inventory')} <ArrowRight size={15} /></Link></article>
      </section>
      <section className="panel recent-orders"><div className="panel-heading"><div><span className="eyebrow">{t('THE LATEST')}</span><h2>{t('Recent orders')}</h2></div><Link className="text-link" to="/admin/products">{t('View all orders')} <ArrowRight size={14} /></Link></div><div className="table-scroll"><table><thead><tr><th>{t('Order')}</th><th>{t('Customer')}</th><th>{t('Date')}</th><th>{t('Total')}</th><th>{t('Status')}</th><th /></tr></thead><tbody>{orders.map((order, i) => <tr key={order[0]}><td className="table-strong">{order[0]}</td><td>{order[1]}</td><td>{t(order[2])}</td><td className="table-strong">{order[3]}</td><td><StatusBadge tone={i < 2 ? 'pending' : 'good'}>{order[4]}</StatusBadge></td><td><button className="row-action" aria-label={t('Open order {id}', { id: order[0] })}><ArrowRight size={16} /></button></td></tr>)}</tbody></table></div></section>
      <div className="dashboard-note"><Activity size={16} /><span><b>{t('Everything’s looking fresh.')}</b> {t('Your store is performing 12.8% above last week.')}</span><ArrowDownRight size={16} /></div>
    </>
  );
}
