import { Plus, Star } from 'lucide-react';
import { imageUrl } from '../../data.js';
import { useLocale } from '../../locales/LocaleContext.jsx';

export default function ProductCard({ product, addToCart }) {
  const { t } = useLocale();
  const productName = t(product.name);
  const productImage = product.imageUrl || (product.image ? imageUrl(product.image) : '');
  return <article className="product-card"><div className="product-photo-wrap"><img className="product-photo" src={productImage} alt={productName} loading="lazy" /><span className="product-tag">{t(product.tag)}</span><button className="product-add" onClick={() => addToCart(product)} aria-label={t('Add {product} to cart', { product: productName })}><Plus size={19} /></button></div><div className="product-info"><span className="product-category">{t(product.category)}</span><h3>{productName}</h3><div className="product-price-row"><span><b>${product.price.toFixed(2)}</b><small> / {t(product.unit)}</small></span><span className="product-rating" aria-label={t('4.9 rating')}><Star size={13} fill="currentColor" /> 4.9</span></div></div></article>;
}
