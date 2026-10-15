import { Outlet } from 'react-router-dom';
import AdminHeader from '../components/admin/AdminHeader.jsx';
import { useLocale } from '../locales/LocaleContext.jsx';
import './AdminLayout.css';

export default function AdminLayout() {
  const { t } = useLocale();
  return (
    <div className="admin-shell">
      <AdminHeader />
      <main className="admin-main"><Outlet /></main>
      <footer className="admin-foot"><span>{t('RetailShop operations')}</span><span>{t('Store admin · 2026')}</span></footer>
    </div>
  );
}
