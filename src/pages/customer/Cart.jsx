import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { imageUrl } from '../../data.js';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { formatCurrency } from '../../services/currency.js';

export default function Cart({ cart, changeQuantity }) {
  const { t } = useLocale();
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const count = cart.reduce((total, item) => total + item.quantity, 0);
  const delivery = subtotal >= 45 ? 0 : 4.95;

  return <section className="cart-page">
    <div className="catalog-heading">
      <div>
        <span className="eyebrow">{t('YOUR GOOD THINGS')}</span>
        <h1>{t('Your basket')}</h1>
        <p>{t('{count} items, picked just for you.', { count })}</p>
      </div>
    </div>
    {cart.length ? <div className="cart-layout">
      <div className="cart-items">
        {cart.map((item) => <article className="cart-item" key={item.id}>
          <img src={item.imageUrl || (item.image ? imageUrl(item.image, 240) : '')} alt="" />
          <div className="cart-item-copy">
            <span className="product-category">{t(item.category)}</span>
            <h2>{t(item.name)}</h2>
            <small>{t(item.unit)}</small>
          </div>
          <div className="quantity-control">
            <button type="button" aria-label={t('Remove one {product}', { product: t(item.name) })} onClick={() => changeQuantity(item.id, -1)}>
              {item.quantity === 1 ? <Trash2 size={15} /> : <Minus size={15} />}
            </button>
            <span aria-live="polite">{item.quantity}</span>
            <button type="button" aria-label={t('Add one {product}', { product: t(item.name) })} onClick={() => changeQuantity(item.id, 1)} disabled={item.quantity >= Number(item.inventory)}>
              <Plus size={15} />
            </button>
          </div>
          <strong>{formatCurrency(item.price * item.quantity)}</strong>
        </article>)}
        <Link className="continue-shopping" to="/shop">← {t('Keep exploring the market')}</Link>
      </div>
      <aside className="cart-summary">
        <span className="eyebrow">{t('THE NUMBERS')}</span>
        <h2>{t('Order summary')}</h2>
        <div><span>{t('Subtotal')}</span><b>{formatCurrency(subtotal)}</b></div>
        <div><span>{t('Delivery')}</span><b>{delivery === 0 ? t('On us') : formatCurrency(delivery)}</b></div>
        <div className="summary-total"><span>{t('Total')}</span><strong>{formatCurrency(subtotal + delivery)}</strong></div>
        <p>{subtotal >= 45 ? t('You’ve unlocked free delivery.') : t('{amount} away from free delivery.', { amount: formatCurrency(45 - subtotal) })}</p>
        <Link className="button button-dark checkout-button" to="/checkout">{t('Continue to checkout')} <ArrowRight size={16} /></Link>
      </aside>
    </div> : <div className="empty-state cart-empty">
      <span className="empty-icon"><ShoppingBag size={25} /></span>
      <h2>{t('Your basket is taking a little nap.')}</h2>
      <p>{t('Fill it with fresh, good things from the market.')}</p>
      <Link className="button button-dark" to="/shop">{t('Start shopping')} <ArrowRight size={16} /></Link>
    </div>}
  </section>;
}
