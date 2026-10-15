import { Outlet } from 'react-router-dom';
import CustomerHeader from '../components/customer/CustomerHeader.jsx';
import CustomerNavigation from '../components/customer/CustomerNavigation.jsx';
import CustomerFooter from '../components/customer/CustomerFooter.jsx';
import { useLocale } from '../locales/LocaleContext.jsx';
import './CustomerLayout.css';

export default function CustomerLayout({ cartCount }) {
  const { t } = useLocale();
  return (
    <div className="shop-shell">
      <div className="announcement"><span>{t('Grown close. Delivered with care.')}</span><span>{t('Free delivery on orders over $45')} <b>→</b></span></div>
      <CustomerHeader cartCount={cartCount} />
      <CustomerNavigation />
      <main className="shop-main"><Outlet /></main>
      <CustomerFooter />
    </div>
  );
}
