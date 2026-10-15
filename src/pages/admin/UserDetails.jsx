import { useEffect, useState } from 'react';
import { ArrowLeft, Mail, MapPin, Phone, ShoppingBag } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeading, StatusBadge, StatCard } from './AdminShared.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { getUser } from '../../services/userService.js';

export default function UserDetails() {
  const { t } = useLocale();
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    getUser(id, { signal: controller.signal })
      .then((result) => setUser({
        name: result.fullName ?? result.FullName ?? [result.firstName ?? result.FirstName, result.lastName ?? result.LastName].filter(Boolean).join(' '),
        email: result.email ?? result.Email ?? '',
        phone: result.phoneNumber ?? result.PhoneNumber ?? '',
        joined: result.createdAt ?? result.CreatedAt ?? '',
        address: result.address ?? result.Address ?? '',
        status: result.isActive === false || result.IsActive === false ? 'Inactive' : 'Active',
      }))
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError);
      });
    return () => controller.abort();
  }, [id]);

  const initials = user?.name.split(' ').map((part) => part[0]).slice(0, 2).join('') ?? '';
  return <><Link className="back-link" to="/admin/users"><ArrowLeft size={16} /> {t('All customers link')}</Link><PageHeading title="Customer details" description="A closer look at this customer’s account." /><ApiFeedback loading={!user && !error} error={error} loadingLabel={t('Loading customer details...')} errorLabel={t('Could not load customer details:')} />{user && <><section className="panel user-profile-panel"><div className="profile-summary"><span className="large-avatar">{initials}</span><div><h2>{user.name}</h2><p>{user.joined ? t('Customer since {date}', { date: new Date(user.joined).toLocaleDateString() }) : ''}</p></div><StatusBadge tone={user.status === 'Active' ? 'good' : 'muted'}>{user.status}</StatusBadge></div><div className="profile-contact"><span><Mail size={17} />{user.email}</span><span><Phone size={17} />{user.phone}</span>{user.address && <span><MapPin size={17} />{user.address}</span>}</div></section><section className="panel detail-empty"><div className="empty-icon"><ShoppingBag size={22} /></div><h2>{t('Order history')}</h2><p>{t('Order history unavailable from the configured API.')}</p></section></>}</>;
}
