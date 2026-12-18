import api, { type ApiResponse } from "./api";
import type { CartSummary } from "../types/cart";

export async function getCart(): Promise<CartSummary> {
  const response = await api.get<ApiResponse<CartSummary>>("/cart");
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không thể tải giỏ hàng.");
  return response.data.data;
}

export async function addCartItem(productVariantId: number, quantity = 1): Promise<CartSummary> {
  const response = await api.post<ApiResponse<CartSummary>>("/cart/items", { productVariantId, quantity });
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không thể thêm sản phẩm vào giỏ.");
  return response.data.data;
}

export async function updateCartItem(itemId: number, quantity: number): Promise<CartSummary> {
  const response = await api.patch<ApiResponse<CartSummary>>(`/cart/items/${itemId}`, { quantity });
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không thể cập nhật giỏ hàng.");
  return response.data.data;
}

export async function removeCartItem(itemId: number): Promise<CartSummary> {
  const response = await api.delete<ApiResponse<CartSummary>>(`/cart/items/${itemId}`);
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không thể xóa sản phẩm khỏi giỏ.");
  return response.data.data;
}

export async function clearCart(): Promise<CartSummary> {
  const response = await api.delete<ApiResponse<CartSummary>>("/cart");
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không thể xóa giỏ hàng.");
  return response.data.data;
}


export async function mergeGuestCart(): Promise<CartSummary> {
  const response = await api.post<ApiResponse<CartSummary>>("/cart/merge");
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không thể đồng bộ giỏ hàng.");
  return response.data.data;
}
