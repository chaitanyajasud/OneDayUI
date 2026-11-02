import { useDeferredValue, useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { listUsers } from '../../services/userService.js';
import { PageHeading, StatusBadge } from './AdminShared.jsx';

const roleNames = ['Admin', 'CSR', 'Customer'];

function normalizeUser(user) {
  const status = Number(user.status ?? user.Status ?? 1);
  const role = Number(user.role ?? user.Role ?? 2);
  return {
    id: String(user.id ?? user.Id ?? ''),
    name: [user.firstName ?? user.FirstName, user.lastName ?? user.LastName].filter(Boolean).join(' '),
    email: user.email ?? user.Email ?? '',
    loginName: user.loginName ?? user.LoginName ?? '',
    role: roleNames[role] ?? 'Customer',
    status: user.isActive === false || user.IsActive === false || status !== 1 ? 'Inactive' : 'Active',
  };
}

export default function UserSearch() {
  const { t } = useLocale();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const pageSize = 25;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    listUsers({ search: deferredQuery, page, pageSize, signal: controller.signal })
      .then((result) => {
        setUsers(result.items.map(normalizeUser));
        setTotal(result.total);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [deferredQuery, page, reloadKey]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return <>
    <PageHeading title="Customers" description="Search and manage customer and team accounts." action="Register user" to="/admin/users/new" />
    <ApiFeedback
      loading={loading}
      error={error}
      loadingLabel={t('Loading customers...')}
      errorLabel={t('Could not load customers:')}
      onRetry={() => setReloadKey((key) => key + 1)}
    />
    <section className="panel data-panel">
      <div className="data-toolbar">
        <label className="table-search"><Search size={16} /><input value={query} onChange={(event) => { setPage(1); setQuery(event.target.value); }} placeholder={t('Search by name, email or phone...')} aria-label={t('Search by name, email or phone...')} /></label>
        <span className="table-count">{t('{shown} of {total}', { shown: users.length, total })}</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead><tr><th>{t('Customer')}</th><th>{t('Login name')}</th><th>{t('Role')}</th><th>{t('Status')}</th><th /></tr></thead>
          <tbody>{users.map((user) => <tr key={user.id}>
            <td><span className="user-cell"><span className="user-avatar">{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span><b>{user.name}</b><small>{user.email}</small></span></span></td>
            <td>{user.loginName}</td>
            <td>{t(user.role)}</td>
            <td><StatusBadge tone={user.status === 'Active' ? 'good' : 'muted'}>{t(user.status)}</StatusBadge></td>
            <td><Link className="row-action" aria-label={t('View user {name}', { name: user.name })} to={`/admin/users/${user.id}`}><ArrowRight size={16} /></Link></td>
          </tr>)}</tbody>
        </table>
        {!loading && !error && users.length === 0 && <p className="empty-table">{t('No customers found.')}</p>}
      </div>
      <div className="table-pagination">
        <span>{t('Page {page} of {pages}', { page, pages: pageCount })}</span>
        <div className="row-actions">
          <button className="icon-button small-icon" type="button" title={t('Previous page')} aria-label={t('Previous page')} disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={16} /></button>
          <button className="icon-button small-icon" type="button" title={t('Next page')} aria-label={t('Next page')} disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)}><ChevronRight size={16} /></button>
        </div>
      </div>
    </section>
    <Link to="/admin/users/new" className="quick-link"><Plus size={17} /> {t('Add someone to your community')}</Link>
  </>;
}