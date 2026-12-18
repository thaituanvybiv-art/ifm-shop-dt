import axios from "axios";
import api, { type ApiResponse } from "./api";
import type { Product, ProductQuery } from "../types/product";

function normalizeProduct(raw: Product): Product {
  return {
    ...raw,
    is_new: raw.is_new === true || Number(raw.is_new) === 1,
    is_featured: raw.is_featured === true || Number(raw.is_featured) === 1,
  };
}

export async function getProducts(query: ProductQuery = {}): Promise<Product[]> {
  const response = await api.get<ApiResponse<Product[]>>("/products", {
    params: {
      q: query.q?.trim() || undefined,
      categoryId: query.categoryId,
      category_slug: query.categorySlug || undefined,
      brandId: query.brandId,
      brand_slug: query.brandSlug || undefined,
      min_price: query.minPrice,
      max_price: query.maxPrice,
      sort: query.sort ?? "newest",
    },
  });
  if (!response.data.success || !Array.isArray(response.data.data)) {
    throw new Error(response.data.message || "Dữ liệu sản phẩm không hợp lệ.");
  }
  return response.data.data.map(normalizeProduct);
}

export async function getProductByIdentifier(identifier: string): Promise<Product> {
  const value = identifier.trim();
  if (!value) throw new Error("Thiếu mã hoặc slug sản phẩm.");
  try {
    const response = await api.get<ApiResponse<Product>>(`/products/${encodeURIComponent(value)}`);
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.message || "Không tìm thấy sản phẩm.");
    }
    return normalizeProduct(response.data.data);
  } catch (error: unknown) {
    if (axios.isAxiosError(error)) throw new Error(error.message || "Không thể tải sản phẩm.");
    throw error;
  }
}
