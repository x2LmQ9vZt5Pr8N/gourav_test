'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface CartItem {
  id: string; // Composite key: purifierId_colorId_warrantyId
  purifier: {
    id: string;
    name: string;
    image: string;
    basePrice: number;
    mrp: number;
    tagline: string;
  };
  color: {
    id: string;
    name: string;
    premium: number;
  };
  warranty: {
    id: string;
    displayName: string;
    price: number;
  };
  quantity: number;
  unitPrice: number; // basePrice + color.premium + warranty.price
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: Omit<CartItem, 'id' | 'quantity' | 'unitPrice'>) => void;
  removeFromCart: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, qty: number) => void;
  clearCart: () => void;
  cartCount: number;
  cartTotal: number;
  cartMRP: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [mounted, setMounted] = useState(false);

  // Load cart from localStorage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem('droppurity_cart');
    if (savedCart) {
      try {
        setCartItems(JSON.parse(savedCart));
      } catch (e) {
        console.error('Failed to parse cart items:', e);
      }
    }
    setMounted(true);
  }, []);

  // Sync cart to localStorage whenever it changes
  useEffect(() => {
    if (mounted) {
      localStorage.setItem('droppurity_cart', JSON.stringify(cartItems));
    }
  }, [cartItems, mounted]);

  const addToCart = (item: Omit<CartItem, 'id' | 'quantity' | 'unitPrice'>) => {
    const compositeId = `${item.purifier.id}_${item.color.id}_${item.warranty.id}`;
    const unitPrice = item.purifier.basePrice + item.color.premium + item.warranty.price;

    setCartItems((prevItems) => {
      const existingIdx = prevItems.findIndex((i) => i.id === compositeId);
      if (existingIdx > -1) {
        // Increment quantity of existing duplicate spec item
        const updated = [...prevItems];
        updated[existingIdx].quantity += 1;
        return updated;
      }
      // Add as new cart item
      return [...prevItems, { ...item, id: compositeId, quantity: 1, unitPrice }];
    });
  };

  const removeFromCart = (cartItemId: string) => {
    setCartItems((prevItems) => prevItems.filter((item) => item.id !== cartItemId));
  };

  const updateQuantity = (cartItemId: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(cartItemId);
      return;
    }
    setCartItems((prevItems) =>
      prevItems.map((item) => (item.id === cartItemId ? { ...item, quantity: qty } : item))
    );
  };

  const clearCart = () => {
    setCartItems([]);
  };

  // Derived states
  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  
  const cartTotal = cartItems.reduce(
    (acc, item) => acc + (item.unitPrice * item.quantity),
    0
  );

  const cartMRP = cartItems.reduce(
    (acc, item) => {
      const unitMRP = item.purifier.mrp + item.color.premium + item.warranty.price;
      return acc + (unitMRP * item.quantity);
    },
    0
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartCount,
        cartTotal,
        cartMRP,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
