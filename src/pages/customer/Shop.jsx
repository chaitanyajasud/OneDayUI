import { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../../components/customer/ProductCard.jsx';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { useLocale } from '../../locales/LocaleContext.jsx';
import {
  categoriesFromProducts,
  listCategories,
  listProducts,
} from '../../services/productService.js';

export default function Shop({ addToCart, cart, changeQuantity }) {
  const { language, t } = useLocale();
  const [params, setParams] = useSearchParams();
  const [sort, setSort] = useState('Featured');
  const [products, setProducts] = useState([]);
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
      .then(([productRows, categoryRows]) => {
        setProducts(productRows);
        setCategories(categoriesFromProducts(productRows, categoryRows));
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError);
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [reloadKey]);

  const categoryKey = params.get('category') ?? 'All products';
  const category = t(categoryKey);
  const search = (params.get('q') ?? '').trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = products.filter((product) => {
      const matchesCategory =
        categoryKey === 'All products' || product.category === categoryKey;
      const searchableText =
        `${product.name} ${product.category} ${t(product.name)} ${t(product.category)}`.toLowerCase();
      const matchesSearch = !search || searchableText.includes(search);
      return matchesCategory && matchesSearch;
    });

    if (sort === 'Price: low to high')
      return [...list].sort((a, b) => a.price - b.price);
    if (sort === 'Price: high to low')
      return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [categoryKey, language, search, sort]);

  return (
    <section className="catalog-page">
      <div className="catalog-heading">
        <div>
          <span className="eyebrow">{t('GOOD THINGS, GROWN CLOSE')}</span>
          <h1>
            {search
              ? t('Results for “{query}”', { query: params.get('q') })
              : categoryKey === 'All products'
                ? t('Shop the market')
                : category}
          </h1>
          <p>{t('Seasonal favorites and everyday staples, picked with care.')}</p>
        </div>

        <label className="sort-control">
          <SlidersHorizontal size={17} />
          <span>{t('Sort')}</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label={t('Sort products')}
          >
            <option value="Featured">{t('Featured')}</option>
            <option value="Price: low to high">{t('Price: low to high')}</option>
            <option value="Price: high to low">{t('Price: high to low')}</option>
          </select>
        </label>
      </div>

      <div className="catalog-filters">
        <button
          className={categoryKey === 'All products' ? 'selected' : ''}
          onClick={() =>
            setParams((current) => {
              const next = new URLSearchParams(current);
              next.delete('category');
              return next;
            })
          }
        >
          {t('All products')}
        </button>

        {categories.map((item) => (
          <button
            className={categoryKey === item.name ? 'selected' : ''}
            onClick={() =>
              setParams((current) => {
                const next = new URLSearchParams(current);
                next.set('category', item.name);
                return next;
              })
            }
            key={item.id}
          >
            {t(item.name)}
          </button>
        ))}

        <span>{t('{count} products', { count: filtered.length })}</span>
      </div>

      <ApiFeedback
        loading={loading}
        error={error}
        loadingLabel={t('Loading products...')}
        errorLabel={t('Could not load products:')}
        onRetry={() => setReloadKey((key) => key + 1)}
      />

      {!loading && filtered.length ? (
        <div className="product-grid catalog-grid">
          {filtered.map((product) => (
            <ProductCard
              product={product}
              addToCart={addToCart}
              cartQuantity={cart.find((item) => String(item.id) === String(product.id))?.quantity ?? 0}
              changeQuantity={changeQuantity}
              key={product.id}
            />
          ))}
        </div>
      ) : !loading && !error ? (
        <div className="empty-state">
          <h2>{t('Nothing on this shelf yet.')}</h2>
          <p>{t('Try another aisle and see what’s fresh.')}</p>
        </div>
      ) : null}
    </section>
  );
}