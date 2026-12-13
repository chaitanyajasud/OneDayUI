import { useEffect, useState } from 'react';
import { ArrowLeft, Save, ShoppingBag, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { getCustomerBalance, listOrders } from '../../services/orderService.js';
import { formatCurrency } from '../../services/currency.js';
import { deactivateUser, getUser, updateUser } from '../../services/userService.js';
import { PageHeading, StatusBadge } from './AdminShared.jsx';

const roleNames = ['Admin', 'CSR', 'Customer'];

function mapUser(result) {
  const status = Number(result.status ?? result.Status ?? 1);
  const roleValue = Number(result.role ?? result.Role ?? 2);
  return {
    id: String(result.id ?? result.Id ?? ''),
    firstName: result.firstName ?? result.FirstName ?? '',
    lastName: result.lastName ?? result.LastName ?? '',
    name: [result.firstName ?? result.FirstName, result.lastName ?? result.LastName].filter(Boolean).join(' '),
    loginName: result.loginName ?? result.LoginName ?? '',
    email: result.email ?? result.Email ?? '',
    phone: result.phoneNumber ?? result.PhoneNumber ?? '',
    role: roleNames[roleValue] ?? 'Customer',
    status: status === 1 ? 'Active' : 'Inactive',
  };
}

export default function UserDetails() {
  const { t } = useLocale();
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [balance, setBalance] = useState(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    Promise.all([
      getUser(id, { signal: controller.signal }),
      listOrders({ customerId: Number(id), pageSize: 100, signal: controller.signal }),
      getCustomerBalance(id, { signal: controller.signal }),
    ])
      .then(([result, customerOrders, customerBalance]) => {
        setUser(mapUser(result));
        setOrders(customerOrders);
        setBalance(customerBalance);
      })
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError); });
    return () => controller.abort();
  }, [id, reloadKey]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const values = new FormData(event.currentTarget);
    try {
      const result = await updateUser(id, {
        firstName: values.get('firstName'),
        lastName: values.get('lastName'),
        email: values.get('email'),
        phoneNumber: values.get('phoneNumber'),
        role: values.get('role'),
      });
      setUser(mapUser(result));
      setEditing(false);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSaving(false);
    }
  }

  async function deactivate() {
    if (!window.confirm(t('Deactivate user {name}?', { name: user.name }))) return;
    try {
      await deactivateUser(id);
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setError(requestError);
    }
  }

  const initials = user?.name.split(' ').map((part) => part[0]).slice(0, 2).join('') ?? '';
  return <><Link className="back-link" to="/admin/users"><ArrowLeft size={16} /> {t('All customers link')}</Link><PageHeading title="User details" description="Manage account access and review customer activity." /><ApiFeedback loading={!user && !error} error={error && !user ? error : null} loadingLabel={t('Loading user details...')} errorLabel={t('Could not load user details:')} />{user && <>
    <section className="panel user-profile-panel"><div className="profile-summary"><span className="large-avatar">{initials}</span><div><h2>{user.name}</h2><p>{user.loginName} · {t(user.role)}</p></div><StatusBadge tone={user.status === 'Active' ? 'good' : 'muted'}>{t(user.status)}</StatusBadge><div className="row-actions"><button className="icon-button small-icon" type="button" title={t('Edit user')} aria-label={t('Edit user')} onClick={() => setEditing((value) => !value)}><Save size={16} /></button>{user.status === 'Active' && <button className="icon-button small-icon" type="button" title={t('Deactivate user')} aria-label={t('Deactivate user')} onClick={deactivate}><Trash2 size={16} /></button>}</div></div><div className="profile-contact"><span>{user.email}</span><span>{user.phone || '—'}</span><span>{t('Outstanding balance')}: {formatCurrency(balance?.outstanding ?? 0)}</span></div></section>
    {editing && <form className="panel edit-form" onSubmit={save}><div className="form-body"><div className="form-grid"><label className="field">{t('First name')}<input name="firstName" required defaultValue={user.firstName} /></label><label className="field">{t('Last name')}<input name="lastName" required defaultValue={user.lastName} /></label><label className="field">{t('Email address')}<input name="email" type="email" required defaultValue={user.email} /></label><label className="field">{t('Phone number')}<input name="phoneNumber" defaultValue={user.phone} /></label><label className="field">{t('Role')}<select name="role" defaultValue={user.role}><option value="Admin">{t('Admin')}</option><option value="CSR">CSR</option><option value="Customer">{t('Customer')}</option></select></label></div>{error && <div className="form-error" role="alert">{error.message}</div>}</div><div className="form-footer"><button className="button button-dark" type="submit" disabled={saving}><Save size={16} />{saving ? t('Saving...') : t('Save changes')}</button></div></form>}
    <section className="panel data-panel"><div className="panel-heading"><div><span className="eyebrow">{t('ORDER HISTORY')}</span><h2>{t('Orders')}</h2></div></div>{orders.length ? <div className="table-scroll"><table><thead><tr><th>{t('Order')}</th><th>{t('Date')}</th><th>{t('Status')}</th><th>{t('Total')}</th></tr></thead><tbody>{orders.map((order) => <tr key={order.orderId}><td><Link to={`/admin/orders/${encodeURIComponent(order.orderId)}`}>{order.orderId}</Link></td><td>{new Date(order.orderDate).toLocaleDateString()}</td><td>{t(order.status)}</td><td>{formatCurrency(order.totalAmount)}</td></tr>)}</tbody></table></div> : <div className="detail-empty"><div className="empty-icon"><ShoppingBag size={22} /></div><p>{t('No orders found.')}</p></div>}</section>
  </>}</>;
}
