export interface ProductImage {
  id: number;
  url: string;
  alt_text?: string | null;
  is_primary?: boolean;
  sort_order?: number;
}

export interface ProductVariant {
  id: number;
  sku: string;
  variant_name: string;
  color: string | null;
  ram: string | null;
  storage: string | null;
  size: string | null;
  price: number | string;
  stock_quantity: number;
  status: "active" | "out_of_stock" | "inactive";
}

export interface ProductSpecification {
  id: number;
  spec_group: string | null;
  spec_name: string;
  spec_value: string;
  sort_order: number;
}

export interface Product {
  id: number;
  category_id: number | null;
  category_name?: string | null;
  category_slug?: string | null;

  brand_id: number;
  brand_name: string | null;
  brand_slug?: string | null;
  brand_logo_url?: string | null;

  name: string;
  slug: string;
  description: string | null;
  warranty_months?: number;
  specs?: Record<string, string>;

  price: number | string;
  stock_quantity: number;
  image_url: string | null;

  status?: string;
  created_at?: string;
  updated_at?: string;
  is_new?: boolean;
  is_featured?: boolean;
  featured_sort_order?: number;
  discount_percent?: number | string | null;
  sale_price?: number | string | null;
  discount_starts_at?: string | null;
  discount_ends_at?: string | null;

  // Các trường được trả về ở API chi tiết.
  images?: ProductImage[];
  variants?: ProductVariant[];
  specifications?: ProductSpecification[];
}

export type ProductSort =
  | "newest"
  | "price_asc"
  | "price_desc";

export interface ProductQuery {
  q?: string;
  categoryId?: number;
  categorySlug?: string;
  brandId?: number;
  brandSlug?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: ProductSort;
}
