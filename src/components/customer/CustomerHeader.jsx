import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search, ShoppingBag, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { logoutUser } from '../../services/userService.js';

export default function CustomerHeader({ cartCount }) {
  const { t } = useLocale();
  const brandName = t('Store brand name');
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);

  useEffect(() => {
    function closeOutside(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setAccountOpen(false);
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <header className="shop-header">
      <Link className="shop-brand" to="/"><span className="shop-brand-icon">{brandName.charAt(0).toLowerCase()}.</span><span>{brandName}<small>{t('GOOD FOOD, GOOD MOOD')}</small></span></Link>
      <form className="shop-search" action="/shop"><Search size={19} /><input name="q" type="search" placeholder={t('Search groceries and products...')} aria-label={t('Search groceries and products')} /><kbd>⌘ K</kbd></form>
      <div className="shop-header-tools">
        <div className="customer-account-menu" ref={accountRef}>
          <button className="shop-account" type="button" aria-expanded={accountOpen} onClick={() => setAccountOpen((open) => !open)}><UserRound size={19} /><span>{t('Account')}</span><ChevronDown size={13} /></button>
          {accountOpen && <div className="customer-account-dropdown"><Link to="/account" onClick={() => setAccountOpen(false)}>{t('My account')}</Link><Link to="/orders" onClick={() => setAccountOpen(false)}>{t('My orders')}</Link><Link to="/login" onClick={() => { logoutUser(); setAccountOpen(false); }}>{t('Logout')}</Link></div>}
        </div>
        <Link className="shop-cart-link" to="/cart" aria-label={t('Cart, {count} items', { count: cartCount })}><ShoppingBag size={20} /><span>{t('Cart')}</span><b>{cartCount}</b></Link>
      </div>
    </header>
  );
}
