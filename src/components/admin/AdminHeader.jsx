import { Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import AdminNavigation from './AdminNavigation.jsx';
import AdminProfileMenu from './AdminProfileMenu.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';

export default function AdminHeader() {
  const { t } = useLocale();
  return (
    <header className="admin-header">
      <div className="admin-header-top">
        <Link className="admin-brand" to="/admin/dashboard"><span className="brand-mark">R</span><span>RetailShop <small>{t('OPERATIONS')}</small></span></Link>
        <div className="admin-header-actions">
          <span className="store-status"><i /> {t('Store open')}</span>
          <Link className="icon-button settings-button" to="/admin/settings" aria-label={t('Settings')} title={t('Settings')}><Settings2 size={19} /></Link>
          <AdminProfileMenu />
        </div>
      </div>
      <AdminNavigation />
    </header>
  );
}
