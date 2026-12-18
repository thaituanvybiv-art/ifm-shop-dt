import api, { type ApiResponse } from "./api";
import type { Category } from "../types/category";

export async function getCategories(): Promise<Category[]> {
  const response = await api.get<ApiResponse<Category[]>>("/categories");
  if (!response.data.success || !Array.isArray(response.data.data)) {
    throw new Error(response.data.message || "Không thể tải danh mục sản phẩm.");
  }
  return response.data.data;
}
