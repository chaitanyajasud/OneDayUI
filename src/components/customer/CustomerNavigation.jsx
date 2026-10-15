import { Heart, House, LayoutGrid, ShoppingBag, UserRound } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';

const links = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/shop', label: 'Shop', icon: ShoppingBag },
  { to: '/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/orders', label: 'My Orders', icon: Heart },
];

export default function CustomerNavigation() {
  const { t } = useLocale();
  return (
    <>
      <nav className="shop-nav" aria-label={t('Shopping navigation')}>{links.map(({ to, label, icon: Icon, end }) => <NavLink end={end} to={to} key={label}>{t(label === 'Shop' ? 'Nav: Shop' : label === 'My Orders' ? 'Nav: My Orders' : label)}</NavLink>)}<span className="shop-nav-note">{t('A little better, every day')} <span>✳</span></span></nav>
      <nav className="mobile-bottom-nav" aria-label={t('Mobile shopping navigation')}>
        <NavLink end to="/"><House size={19} /><span>{t('Home')}</span></NavLink>
        <NavLink to="/categories"><LayoutGrid size={19} /><span>{t('Categories')}</span></NavLink>
        <NavLink to="/cart"><ShoppingBag size={19} /><span>{t('Cart')}</span></NavLink>
        <NavLink to="/account"><UserRound size={19} /><span>{t('Account')}</span></NavLink>
      </nav>
    </>
  );
}
