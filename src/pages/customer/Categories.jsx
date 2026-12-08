import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { imageUrl } from '../../data.js';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { categoriesFromProducts, listCategories, listProducts } from '../../services/productService.js';

export default function Categories() {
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

  const colors = ['sage', 'peach', 'yellow', 'blue'];
  const photos = ['photo-1540420773420-3366772f4999', 'photo-1509440159596-0249088772ff', 'photo-1628088062854-d1870b4553da', 'photo-1490645935967-10de6ba17061'];
  return <section className="catalog-page"><div className="catalog-heading"><div><span className="eyebrow">{t('FIND YOUR FAVORITES')}</span><h1>{t('Explore categories')}</h1><p>{t('Good things grow in every aisle.')}</p></div></div><ApiFeedback loading={loading} error={error} loadingLabel={t('Loading products...')} errorLabel={t('Could not load products:')} onRetry={() => setReloadKey((key) => key + 1)} />{!loading && !error && <div className="customer-category-grid">{categories.map((category, index) => <Link className={`customer-category-card ${colors[index % colors.length]}`} to={`/shop?category=${encodeURIComponent(category.name)}`} key={category.id}><img src={category.imageUrl || imageUrl(photos[index % photos.length], 900)} alt="" /><div className="customer-category-copy"><span>{t('AISLE {number}', { number: `0${index + 1}` })} · {t('{count} items', { count: category.count })}</span><h2>{t(category.name)}</h2><span className="category-explore">{t('Explore aisle')} <ArrowRight size={16} /></span></div></Link>)}</div>}</section>;
}
