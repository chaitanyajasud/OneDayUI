import { useEffect, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeading, StatusBadge } from './AdminShared.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { listUsers } from '../../services/userService.js';

function normalizeUser(user) {
  return {
    id: String(user.userId ?? user.UserId ?? user.id ?? user.Id ?? ''),
    name: user.fullName ?? user.FullName ?? [user.firstName ?? user.FirstName, user.lastName ?? user.LastName].filter(Boolean).join(' '),
    email: user.email ?? user.Email ?? '',
    joined: user.joinedDate ?? user.JoinedDate ?? user.createdAt ?? user.CreatedAt ?? '',
    orders: Number(user.ordersCount ?? user.OrdersCount ?? 0),
    status: user.isActive === false || user.IsActive === false ? 'Inactive' : 'Active',
  };
}

export default function UserSearch() {
  const { t } = useLocale();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    listUsers({ signal: controller.signal })
      .then((items) => setUsers(items.map(normalizeUser)))
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [reloadKey]);

  const shown = users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query.toLowerCase()));
  return <><PageHeading title="Customers" description="Get to know the people who make your store special." action="Register user" to="/admin/users/new" /><ApiFeedback loading={loading} error={error} loadingLabel={t('Loading customers...')} errorLabel={t('Could not load customers:')} onRetry={() => setReloadKey((key) => key + 1)} /><section className="panel data-panel"><div className="data-toolbar"><label className="table-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Search by name or email...')} aria-label={t('Search by name or email...')} /></label><span className="table-count">{t('{shown} of {total}', { shown: shown.length, total: users.length })}</span></div><div className="table-scroll"><table><thead><tr><th>{t('Customer')}</th><th>{t('Joined')}</th><th>{t('Status')}</th><th /></tr></thead><tbody>{shown.map((user) => <tr key={user.id}><td><span className="user-cell"><span className="user-avatar">{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span><b>{user.name}</b><small>{user.email}</small></span></span></td><td>{user.joined ? new Date(user.joined).toLocaleDateString() : '—'}</td><td><StatusBadge tone={user.status === 'Active' ? 'good' : 'muted'}>{user.status}</StatusBadge></td><td><Link className="row-action" aria-label={t('View user {name}', { name: user.name })} to={`/admin/users/${user.id}`}><ArrowRight size={16} /></Link></td></tr>)}</tbody></table>{!loading && !error && shown.length === 0 && <p className="empty-table">{t('No customers found.')}</p>}</div><div className="table-pagination"><span>{t('Showing {count} customers', { count: shown.length })}</span></div></section><Link to="/admin/users/new" className="quick-link"><Plus size={17} /> {t('Add someone to your community')}</Link></>;
}
