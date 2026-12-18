export interface CartItem {
  id: number;
  product_variant_id: number;
  quantity: number;
  sku: string;
  variant_name: string;
  color: string | null;
  ram: string | null;
  storage: string | null;
  unit_price: number;
  stock_quantity: number;
  product_id: number;
  product_name: string;
  product_slug: string;
  image_url: string | null;
  brand_name: string | null;
  line_total: number;
}

export interface CartSummary {
  cartId: number | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
}

export const emptyCart: CartSummary = {
  cartId: null,
  items: [],
  itemCount: 0,
  subtotal: 0,
};
