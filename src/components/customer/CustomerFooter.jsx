import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locales/LocaleContext.jsx';

export default function CustomerFooter() {
  const { t } = useLocale();
  const brandName = t('Store brand name');
  return (
    <footer className="shop-footer">
      <div className="footer-top"><div><Link className="shop-brand footer-brand" to="/"><span className="shop-brand-icon">{brandName.charAt(0).toLowerCase()}.</span><span>{brandName}<small>{t('GOOD FOOD, GOOD MOOD')}</small></span></Link><p>{t('Good things grow when they’re shared.')}</p></div><div className="footer-links"><Link to="/shop">{t('Shop all')}</Link><Link to="/categories">{t('Our categories')}</Link><Link to="/orders">{t('Order history')}</Link></div><Link className="footer-contact" to="/account">{t('Need a hand?')} <ArrowUpRight size={16} /></Link></div>
      <div className="footer-bottom"><span>{t('Store copyright')}</span><span>{t('Thoughtfully sourced. Happily delivered.')}</span><Link to="/admin/dashboard">{t('Store admin')}</Link></div>
    </footer>
  );
}
