import { useEffect, useRef, useState } from 'react';
import { ChevronDown, CreditCard, LayoutDashboard, Package, ReceiptText, Users, Tags } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';

const groups = [
  { name: 'Product Manager', icon: Package, items: [
    ['Add New Product', '/admin/products/new'], ['Products', '/admin/products'], ['Update Product', '/admin/products/1/edit'],
    ['Add Category', '/admin/categories/new'], ['Add Product Image', '/admin/products/1/images'],
  ] },
  { name: 'User Manager', icon: Users, items: [
    ['User Search', '/admin/users'], ['User Details', '/admin/users/1001'], ['User Registration', '/admin/users/new'],
  ] },
];

export default function AdminNavigation() {
  const { t } = useLocale();
  const [open, setOpen] = useState(null);
  const navRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    function closeOutside(event) {
      if (!navRef.current?.contains(event.target)) setOpen(null);
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setOpen(null);
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  useEffect(() => setOpen(null), [location.pathname]);

  return (
    <nav className="admin-nav" aria-label={t('Admin navigation')} ref={navRef}>
      <Link className={`admin-nav-link ${location.pathname === '/admin/dashboard' ? 'active' : ''}`} to="/admin/dashboard"><LayoutDashboard size={17} /> {t('Dashboard')}</Link>
      <Link className={`admin-nav-link ${location.pathname === '/admin/categories' ? 'active' : ''}`} to="/admin/categories"><Tags size={17} /> {t('Categories')}</Link>
      <Link className={`admin-nav-link ${location.pathname === '/admin/payments' ? 'active' : ''}`} to="/admin/payments"><CreditCard size={17} /> {t('Payments')}</Link>
      <Link className={`admin-nav-link ${location.pathname === '/admin/orders' ? 'active' : ''}`} to="/admin/orders"><Package size={17} /> {t('Orders')}</Link>
      <Link className={`admin-nav-link ${location.pathname === '/admin/orders/new' ? 'active' : ''}`} to="/admin/orders/new"><Package size={17} /> {t('Add order')}</Link>
      <Link className={`admin-nav-link ${location.pathname === '/admin/transactions' ? 'active' : ''}`} to="/admin/transactions"><ReceiptText size={17} /> {t('Transactions')}</Link>
      {groups.map(({ name, icon: Icon, items }) => {
        const active = items.some(([, path]) => path === location.pathname);
        return (
          <div className="admin-nav-group" key={name}>
            <button className={`admin-nav-link nav-menu-trigger ${active ? 'active' : ''}`} type="button" aria-expanded={open === name} onClick={() => setOpen((current) => current === name ? null : name)}>
              <Icon size={17} /> {t(name)} <ChevronDown className={open === name ? 'chevron-up' : ''} size={15} />
            </button>
            {open === name && <div className="admin-dropdown">{items.map(([label, path]) => <Link className={location.pathname === path ? 'selected' : ''} to={path} key={label}>{t(label === 'Add New Product' ? 'Menu: Add New Product' : label === 'Update Product' ? 'Menu: Update Product' : label)}</Link>)}</div>}
          </div>
        );
      })}
    </nav>
  );
}
