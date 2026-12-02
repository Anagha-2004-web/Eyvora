import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const emptyCart = { items: [], itemCount: 0, totalQuantity: 0, subtotal: 0, checkoutReady: false, checkoutMessage: 'Your cart is empty.' };

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState(emptyCart);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(emptyCart);
      return emptyCart;
    }
    setLoading(true);
    try {
      const { data } = await api.get('/api/cart');
      setCart(data || emptyCart);
      return data;
    } catch {
      setCart(emptyCart);
      return emptyCart;
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => { refresh(); }, [refresh]);

  const addItem = async (productId, quantity = 1, selectedSize) => {
    await api.post('/api/cart/items', { productId, quantity, selectedSize });
    return refresh();
  };

  const updateItem = async (cartId, quantity, selectedSize) => {
    await api.put(`/api/cart/items/${cartId}`, { quantity, selectedSize });
    return refresh();
  };

  const removeItem = async (cartId) => {
    await api.delete(`/api/cart/items/${cartId}`);
    return refresh();
  };

  const clear = async () => {
    await api.delete('/api/cart');
    return refresh();
  };

  const value = useMemo(() => ({
    cart,
    loading,
    refresh,
    addItem,
    updateItem,
    removeItem,
    clear,
    count: cart?.totalQuantity || 0,
    getErrorMessage,
  }), [cart, loading, refresh]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
