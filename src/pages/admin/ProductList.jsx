import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeading, StatusBadge } from './AdminShared.jsx';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { imageUrl } from '../../data.js';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { formatCurrency } from '../../services/currency.js';
import { deleteProduct, listProducts } from '../../services/productService.js';

export default function ProductList() {
  const { t } = useLocale();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    listProducts({ signal: controller.signal })
      .then(setProducts)
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [reloadKey]);

  async function handleDelete(product) {
    if (!window.confirm(t('Confirm delete product', { product: t(product.name) }))) return;
    try {
      await deleteProduct(product.id);
      setProducts((current) => current.filter((item) => item.id !== product.id));
    } catch (requestError) {
      setError(requestError);
    }
  }

  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))];
  const filteredProducts = products.filter((product) => {
    const matchesQuery = `${product.name} ${product.category}`.toLowerCase().includes(query.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || product.category === categoryFilter;
    const matchesStatus = statusFilter === 'all'
      || (statusFilter === 'low' ? product.inventory < 5 : product.inventory >= 5);
    return matchesQuery && matchesCategory && matchesStatus;
  });

  return <><PageHeading title="Products" description="Manage your catalog, pricing, and stock levels." action="Add product" to="/admin/products/new" /><ApiFeedback loading={loading} error={error} loadingLabel={t('Loading products...')} errorLabel={t('Could not load products:')} onRetry={() => setReloadKey((key) => key + 1)} /><section className="panel data-panel"><div className="data-toolbar"><label className="table-search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Search products...')} aria-label={t('Search products...')} /></label><select aria-label={t('Filter by category')} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">{t('All categories')}</option>{categories.map((category) => <option value={category} key={category}>{t(category)}</option>)}</select><select aria-label={t('Filter by status')} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">{t('All statuses')}</option><option value="available">{t('In stock')}</option><option value="low">{t('Low stock')}</option></select><span className="table-count">{t('{count} products', { count: filteredProducts.length })}</span></div><div className="table-scroll"><table><thead><tr><th>{t('Product')}</th><th>{t('Category')}</th><th>{t('Price')}</th><th>{t('Stock')}</th><th>{t('Status')}</th><th>{t('Actions')}</th></tr></thead><tbody>{filteredProducts.map((product) => <tr key={product.id}><td><span className="product-cell"><img src={product.imageUrl || (product.image ? imageUrl(product.image, 96) : '')} alt="" /><span><b>{t(product.name)}</b><small>{product.id}</small></span></span></td><td>{t(product.category)}</td><td className="table-strong">{formatCurrency(product.price)}</td><td>{t('{count} units', { count: product.inventory })}</td><td><StatusBadge tone={product.inventory < 5 ? 'pending' : 'good'}>{product.inventory < 5 ? 'Low stock' : 'In stock'}</StatusBadge></td><td><div className="row-actions"><Link className="icon-button small-icon" title={t('Edit {product}', { product: t(product.name) })} aria-label={t('Edit {product}', { product: t(product.name) })} to={`/admin/products/${product.id}/edit`}><Pencil size={15} /></Link><Link className="icon-button small-icon" title={t('Manage {product} images', { product: t(product.name) })} aria-label={t('Manage {product} images', { product: t(product.name) })} to={`/admin/products/${product.id}/images`}><ImagePlus size={15} /></Link><button className="icon-button small-icon" title={t('Delete {product}', { product: t(product.name) })} aria-label={t('Delete {product}', { product: t(product.name) })} onClick={() => handleDelete(product)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table>{!loading && !error && filteredProducts.length === 0 && <p className="empty-table">{t('No products found.')}</p>}</div></section><Link className="quick-link" to="/admin/products/new"><Plus size={17} /> {t('Create a new product')}</Link></>;
}
