import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { storage } from '../utils/storage.js';

const CartContext = createContext(null);

function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const { part, quantity = 1 } = action;
      const existing = state.find((i) => i.part._id === part._id);
      if (existing) {
        return state.map((i) => (i.part._id === part._id ? { ...i, quantity: i.quantity + quantity } : i));
      }
      return [...state, { part: { _id: part._id, name: part.name, article: part.article, price: part.price, imageUrl: part.imageUrl }, quantity }];
    }
    case 'setQuantity':
      return state.map((i) => (i.part._id === action.id ? { ...i, quantity: Math.max(1, Math.min(1000, action.quantity)) } : i));
    case 'remove':
      return state.filter((i) => i.part._id !== action.id);
    case 'clear':
      return [];
    default:
      return state;
  }
}

// Корзина — useReducer + сохранение в localStorage
export function CartProvider({ children }) {
  const [items, dispatch] = useReducer(cartReducer, undefined, () => storage.get('cart', []));

  useEffect(() => storage.set('cart', items), [items]);

  const value = useMemo(() => {
    const count = items.reduce((s, i) => s + i.quantity, 0);
    const total = Math.round(items.reduce((s, i) => s + i.quantity * i.part.price, 0) * 100) / 100;
    return { items, count, total, dispatch };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
