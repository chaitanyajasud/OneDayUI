import { Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { imageUrl } from '../../data.js';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { formatCurrency } from '../../services/currency.js';

export default function ProductCard({ product, addToCart, cartQuantity = 0, changeQuantity }) {
  const { t } = useLocale();
  const navigate = useNavigate();
  const productName = t(product.name);
  const productImage = product.imageUrl || (product.image ? imageUrl(product.image) : '');
  const inventory = Number(product.inventory);
  const outOfStock = !Number.isFinite(inventory) || inventory <= 0;
  const atStockLimit = cartQuantity >= inventory;

  function buyNow() {
    if (outOfStock) return;
    addToCart(product);
    navigate('/checkout');
  }

  return <article className="product-card">
    <div className="product-photo-wrap">
      <img className="product-photo" src={productImage} alt={productName} loading="lazy" />
      <span className="product-tag">{t(product.tag)}</span>
      {cartQuantity > 0 ? <div className="product-card-quantity" aria-label={t('{product}, quantity {count}', { product: productName, count: cartQuantity })}>
        <button type="button" onClick={() => changeQuantity(product.id, -1)} aria-label={t('Remove one {product}', { product: productName })}><Minus size={15} /></button>
        <span aria-live="polite">{cartQuantity}</span>
        <button type="button" onClick={() => addToCart(product)} disabled={atStockLimit} aria-label={t('Add one {product}', { product: productName })}><Plus size={15} /></button>
      </div> : <button className="product-add" type="button" onClick={() => addToCart(product)} disabled={outOfStock} aria-label={t('Add {product} to cart', { product: productName })}><Plus size={19} /></button>}
    </div>
    <div className="product-info">
      <span className="product-category">{t(product.category)}</span>
      <h3>{productName}</h3>
      <div className="product-price-row">
        <span><b>{formatCurrency(product.price)}</b><small> / {t(product.unit)}</small></span>
        <span className="product-rating" aria-label={t('4.9 rating')}><Star size={13} fill="currentColor" /> 4.9</span>
      </div>
      <button className="button button-dark product-buy-now" type="button" onClick={buyNow} disabled={outOfStock}>
        <ShoppingBag size={14} /> {outOfStock ? t('Out of stock') : t('Buy now')}
      </button>
    </div>
  </article>;
}
