import api, { type ApiResponse } from "./api";
import type { Brand } from "../types/brand";

export async function getBrands(keyword?: string): Promise<Brand[]> {
  const response = await api.get<ApiResponse<Brand[]>>("/brands", {
    params: { q: keyword?.trim() || undefined },
  });
  if (!response.data.success || !Array.isArray(response.data.data)) {
    throw new Error(response.data.message || "Không thể tải danh sách thương hiệu.");
  }
  return response.data.data;
}

export async function getBrandByIdentifier(identifier: string): Promise<Brand> {
  const response = await api.get<ApiResponse<Brand>>(`/brands/${encodeURIComponent(identifier.trim())}`);
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Không tìm thấy thương hiệu.");
  }
  return response.data.data;
}
