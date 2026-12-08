import { Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import AdminNavigation from './AdminNavigation.jsx';
import AdminProfileMenu from './AdminProfileMenu.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';

export default function AdminHeader() {
  const { t, isEditMode, setIsEditMode } = useLocale();
  const brandName = t('Store brand name');
  return (
    <header className="admin-header">
      <div className="admin-header-top">
        <Link className="admin-brand" to="/admin/dashboard"><span className="brand-mark">{brandName.charAt(0)}</span><span>{t('RetailShop operations')}</span></Link>
        <div className="admin-header-actions">
          {import.meta.env.DEV && (
            <button type="button" className="button button-outline" onClick={() => setIsEditMode(!isEditMode)}>
              {isEditMode ? t('Exit edit mode') : t('Edit content')}
            </button>
          )}
          <span className="store-status"><i /> {t('Store open')}</span>
          <Link className="icon-button settings-button" to="/admin/settings" aria-label={t('Settings')} title={t('Settings')}><Settings2 size={19} /></Link>
          <AdminProfileMenu />
        </div>
      </div>
      <AdminNavigation />
    </header>
  );
}
