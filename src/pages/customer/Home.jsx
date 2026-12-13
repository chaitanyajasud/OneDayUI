import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Leaf, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProductCard from '../../components/customer/ProductCard.jsx';
import ApiFeedback from '../../components/ApiFeedback.jsx';
import { imageUrl } from '../../data.js';
import { useLocale } from '../../locales/LocaleContext.jsx';
import { categoriesFromProducts, listCategories, listProducts } from '../../services/productService.js';

export default function Home({ addToCart, cart, changeQuantity }) {
  const { t } = useLocale();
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

  return <>
    <section className="home-hero"><div className="hero-copy"><span className="hero-kicker"><Leaf size={15} /> {t('GOOD FOOD, GROWN CLOSE')}</span><h1>{t('Fresh essentials,')}<br /><em>{t('delivered.')}</em></h1><p>{t('Everyday goodness from people who care about what they grow. Picked fresh, packed with love, at your door when you need it.')}</p><div className="hero-actions"><Link className="button button-dark" to="/shop">{t('Shop this week')} <ArrowRight size={17} /></Link><Link className="hero-text-link" to="/categories">{t('Meet the makers')} <ArrowUpRight size={16} /></Link></div><div className="hero-proof"><span className="proof-avatars"><i>J</i><i>M</i><i>A</i></span><span>{t('Loved by {count}+ local kitchens', { count: '2,400' })}</span><span className="proof-stars" aria-label="5 stars">★★★★★</span></div></div><div className="hero-visual"><img src={imageUrl('photo-1542838132-92c53300491e', 1200)} alt={t('Colorful fresh vegetables at the market')} /><div className="hero-image-label"><span className="label-spark"><Sparkles size={16} /></span><span><b>{t('Picked this morning')}</b><small>{t('From farms within {distance} miles', { distance: 50 })}</small></span><ArrowDownRight size={18} /></div><div className="hero-stamp"><span>{t('GOOD GROWS HERE')}</span><Leaf size={19} /></div></div><span className="hero-index">{t('01 / GOOD THINGS')}</span></section>
    <section className="home-section category-section"><div className="section-heading"><div><span className="eyebrow">{t('A LITTLE OF EVERYTHING')}</span><h2>{t('Shop by')} <em>{t('category lowercase')}</em></h2></div><Link className="text-link" to="/categories">{t('All categories link')} <ArrowRight size={15} /></Link></div><ApiFeedback loading={loading} error={error} loadingLabel={t('Loading products...')} errorLabel={t('Could not load products:')} onRetry={() => setReloadKey((key) => key + 1)} /><div className="category-grid">{categories.map((category, index) => <Link className={`category-tile ${['sage', 'peach', 'yellow', 'blue'][index % 4]}`} to={`/shop?category=${encodeURIComponent(category.name)}`} key={category.id}><img src={imageUrl(['photo-1540420773420-3366772f4999', 'photo-1509440159596-0249088772ff', 'photo-1628088062854-d1870b4553da', 'photo-1490645935967-10de6ba17061'][index % 4], 560)} alt="" loading="lazy" /><div className="category-tile-copy"><span>{t('AISLE {number}', { number: `0${index + 1}` })} — {t('{count} items', { count: category.count })}</span><h3>{t(category.name)}</h3></div><span className="category-arrow"><ArrowRight size={17} /></span></Link>)}</div></section>
    <section className="home-section essentials-section"><div className="section-heading"><div><span className="eyebrow">{t('THE EVERYDAY EDIT')}</span><h2>{t('Daily')} <em>{t('essentials')}</em></h2></div><Link className="text-link" to="/shop">{t('Shop all products')} <ArrowRight size={15} /></Link></div>{!loading && !error && <div className="product-grid">{products.slice(0, 4).map((product) => <ProductCard product={product} addToCart={addToCart} cartQuantity={cart.find((item) => String(item.id) === String(product.id))?.quantity ?? 0} changeQuantity={changeQuantity} key={product.id} />)}</div>}</section>
    <section className="farm-note"><span className="farm-note-mark"><Leaf size={25} /></span><div><span className="eyebrow">{t('A SHORTER TRIP FROM FARM TO FRIDGE')}</span><h2>{t('Good food has a')} <em>{t('good story.')}</em></h2><p>{t('We partner with the small farms, bakers, and makers who put care into every harvest.')}</p></div><Link className="button button-outline" to="/categories">{t('Explore our picks')} <ArrowRight size={16} /></Link></section>
  </>;
}
