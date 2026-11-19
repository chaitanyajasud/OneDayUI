import { useEffect, useState } from 'react';
import AppRoutes from './routes/AppRoutes.jsx';

const CART_STORAGE_KEY = 'retailshop-cart';

function readCart() {
  try {
    const savedCart = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? '[]');
    if (!Array.isArray(savedCart)) throw new TypeError('Saved cart must be an array.');
    return savedCart.filter((item) =>
      item && item.id !== undefined && Number.isFinite(Number(item.price))
      && Number.isInteger(item.quantity) && item.quantity > 0);
  } catch (error) {
    console.error('Could not restore the saved cart.', error);
    return [];
  }
}

export default function App() {
  const [cart, setCart] = useState(readCart);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (error) {
      console.error('Could not save the cart on this device.', error);
    }
  }, [cart]);

  function addToCart(product) {
    setCart((current) => {
      const productId = String(product.id);
      const inventory = Number(product.inventory);
      const existing = current.find((item) => String(item.id) === productId);
      if (Number.isFinite(inventory) && inventory <= (existing?.quantity ?? 0)) return current;
      if (existing) return current.map((item) => String(item.id) === productId ? { ...item, quantity: item.quantity + 1 } : item);
      return [...current, { ...product, quantity: 1 }];
    });
  }

  function changeQuantity(productId, amount) {
    setCart((current) => current
      .map((item) => {
        if (String(item.id) !== String(productId)) return item;
        const nextQuantity = item.quantity + amount;
        const inventory = Number(item.inventory);
        if (amount > 0 && Number.isFinite(inventory) && nextQuantity > inventory) return item;
        return { ...item, quantity: nextQuantity };
      })
      .filter((item) => item.quantity > 0));
  }

  function clearCart() {
    setCart([]);
  }

  return <AppRoutes cart={cart} addToCart={addToCart} changeQuantity={changeQuantity} clearCart={clearCart} />;
}
