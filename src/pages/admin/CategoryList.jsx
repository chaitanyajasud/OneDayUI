import { useEffect, useState } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { imageUrl } from '../../data.js';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { PageHeading } from './AdminShared.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { categoriesFromProducts, listCategories, listProducts } from '../../services/productService.js';

export default function CategoryList() {
  const { t } = useLocale();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    Promise.all([
      listProducts({ signal: controller.signal }),
      listCategories({ signal: controller.signal }),
    ])
      .then(([products, categoryRows]) => setCategories(categoriesFromProducts(products, categoryRows)))
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [reloadKey]);

  const photos = ['photo-1540420773420-3366772f4999', 'photo-1509440159596-0249088772ff', 'photo-1628088062854-d1870b4553da', 'photo-1490645935967-10de6ba17061'];
  return <><PageHeading title="Categories" description="Keep your aisles organized and easy to browse." action={t('Add category action')} to="/admin/categories/new" /><ApiFeedback loading={loading} error={error} loadingLabel={t('Loading products...')} errorLabel={t('Could not load products:')} onRetry={() => setReloadKey((key) => key + 1)} />{!loading && !error && <section className="category-admin-grid">{categories.map((category, index) => <article className="category-admin-card" key={category.id}><img src={imageUrl(photos[index % photos.length], 500)} alt="" /><div className="category-admin-copy"><span className="eyebrow">{t('AISLE {number}', { number: `0${index + 1}` })}</span><h2>{t(category.name)}</h2><p>{t('{count} items', { count: category.count })} {t('in your store')}</p><Link to="/admin/products" aria-label={t('View {category} products', { category: t(category.name) })}><ArrowRight size={17} /></Link></div></article>)}</section>}<div className="panel category-tip"><span className="tip-mark"><Plus size={20} /></span><div><b>{t('A category we’re missing?')}</b><p>{t('Create a new aisle to make products easier to find.')}</p></div><Link className="button button-outline" to="/admin/categories/new">{t('Add category action')}</Link></div></>;
}
