import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import * as cartService from "../services/cartService";
import type { CartSummary } from "../types/cart";
import { emptyCart } from "../types/cart";
import { useAuth } from "../hooks/useAuth";

interface CartContextValue {
  cart: CartSummary;
  itemCount: number;
  subtotal: number;
  loading: boolean;
  error: string;
  refreshCart: () => Promise<void>;
  addItem: (variantId: number, quantity?: number) => Promise<void>;
  updateItem: (itemId: number, quantity: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  clear: () => Promise<void>;
}

export const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [cart, setCart] = useState<CartSummary>(emptyCart);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshCart = useCallback(async () => {
    setLoading(true);
    try {
      const result = await cartService.getCart();
      setCart(result);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải giỏ hàng.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (user?.roles.includes("CUSTOMER")) {
      void refreshCart();
      return;
    }
    setCart(emptyCart);
    setError("");
    setLoading(false);
  }, [authLoading, user?.id, refreshCart]);

  const addItem = useCallback(async (variantId: number, quantity = 1) => {
    if (!user || !user.roles.includes("CUSTOMER")) throw new Error("Vui lòng đăng nhập bằng tài khoản khách hàng để thêm sản phẩm vào giỏ.");
    const result = await cartService.addCartItem(variantId, quantity);
    setCart(result);
    setError("");
  }, [user]);

  const updateItem = useCallback(async (itemId: number, quantity: number) => {
    const result = await cartService.updateCartItem(itemId, quantity);
    setCart(result);
    setError("");
  }, []);

  const removeItem = useCallback(async (itemId: number) => {
    const result = await cartService.removeCartItem(itemId);
    setCart(result);
    setError("");
  }, []);

  const clear = useCallback(async () => {
    const result = await cartService.clearCart();
    setCart(result);
    setError("");
  }, []);

  const value = useMemo(() => ({ cart, itemCount: cart.itemCount, subtotal: cart.subtotal, loading, error, refreshCart, addItem, updateItem, removeItem, clear }), [cart, loading, error, refreshCart, addItem, updateItem, removeItem, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
