import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useLocale } from '../../locales/LocaleContext.jsx';

export function PageHeading({ eyebrow = 'STORE MANAGEMENT', title, description, action, to }) {
  const { t } = useLocale();
  const titleKey = title === 'Add category' ? 'Add category action' : title;
  const actionKey = action === 'Add category' ? 'Add category action' : action;
  return <div className="page-heading"><div><span className="eyebrow">{t(eyebrow)}</span><h1>{t(titleKey)}</h1>{description && <p>{t(description)}</p>}</div>{action && <Link className="button button-dark" to={to}>{t(actionKey)}<ArrowRight size={16} /></Link>}</div>;
}

export function StatCard({ label, value, delta, icon: Icon, tone = 'green' }) {
  const { t } = useLocale();
  return <article className="stat-card"><div className="stat-card-top"><span>{t(label)}</span><span className={`stat-icon ${tone}`}><Icon size={19} /></span></div><strong>{value}</strong><small><b>{delta}</b> {t('vs. last month')}</small></article>;
}

export function SearchField({ placeholder = 'Search...' }) {
  const { t } = useLocale();
  return <label className="table-search"><Search size={16} /><input placeholder={t(placeholder)} aria-label={t(placeholder)} /></label>;
}

export function StatusBadge({ children, tone = 'good' }) {
  const { t } = useLocale();
  return <span className={`status-badge ${tone}`}><i />{t(children)}</span>;
}
