import { createContext, useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Product } from "../types/product";

interface CompareContextValue {
  products: Product[];
  toggleProduct: (product: Product) => boolean;
  removeProduct: (productId: number) => void;
  clear: () => void;
  hasProduct: (productId: number) => boolean;
}

export const CompareContext = createContext<CompareContextValue | undefined>(undefined);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);

  const toggleProduct = useCallback((product: Product) => {
    if (products.some((item) => item.id === product.id)) {
      setProducts((current) => current.filter((item) => item.id !== product.id));
      return false;
    }
    if (products.length >= 4) return false;
    setProducts((current) => current.some((item) => item.id === product.id) ? current : [...current, product]);
    return true;
  }, [products]);

  const removeProduct = useCallback((productId: number) => {
    setProducts((current) => current.filter((product) => product.id !== productId));
  }, []);

  const clear = useCallback(() => setProducts([]), []);
  const hasProduct = useCallback((productId: number) => products.some((product) => product.id === productId), [products]);
  const value = useMemo(() => ({ products, toggleProduct, removeProduct, clear, hasProduct }), [products, toggleProduct, removeProduct, clear, hasProduct]);

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}
