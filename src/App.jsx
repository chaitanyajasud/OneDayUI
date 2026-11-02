import { useState } from 'react';
import AppRoutes from './routes/AppRoutes.jsx';

export default function App() {
  const [cart, setCart] = useState([]);

  function addToCart(product) {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) return current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...current, { ...product, quantity: 1 }];
    });
  }

  function changeQuantity(productId, amount) {
    setCart((current) => current
      .map((item) => item.id === productId ? { ...item, quantity: item.quantity + amount } : item)
      .filter((item) => item.quantity > 0));
  }

  function clearCart() {
    setCart([]);
  }

  return <AppRoutes cart={cart} addToCart={addToCart} changeQuantity={changeQuantity} clearCart={clearCart} />;
}
