import api, { type ApiResponse } from "./api";

export interface ShippingMethod {
  id: number;
  name: string;
  code: string;
  description: string | null;
  base_fee: number;
  free_shipping_threshold: number | null;
  estimated_min_days: number | null;
  estimated_max_days: number | null;
}

export interface CheckoutPayload {
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  province: string;
  district?: string;
  ward?: string;
  addressLine: string;
  postalCode?: string;
  shippingMethodId?: number;
  paymentMethod: "cod" | "bank_transfer" | "vietqr";
  customerNote?: string;
}

export interface CreatedOrder {
  orderId: number;
  orderNo: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  total: number;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  note: string;
}

export interface OrderSummary {
  id: number;
  order_no: string;
  total: number;
  status: string;
  payment_status: string;
  created_at: string;
}

export async function getShippingMethods(): Promise<ShippingMethod[]> {
  const response = await api.get<ApiResponse<ShippingMethod[]>>("/orders/shipping-methods");
  if (!response.data.success || !Array.isArray(response.data.data)) throw new Error(response.data.message || "Không thể tải phương thức giao hàng.");
  return response.data.data;
}

export async function createOrder(payload: CheckoutPayload): Promise<CreatedOrder> {
  const response = await api.post<ApiResponse<CreatedOrder>>("/orders", payload);
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không thể tạo đơn hàng.");
  return response.data.data;
}

export async function getMyOrders(): Promise<OrderSummary[]> {
  const response = await api.get<ApiResponse<OrderSummary[]>>("/orders");
  if (!response.data.success || !Array.isArray(response.data.data)) throw new Error(response.data.message || "Không thể tải lịch sử đơn hàng.");
  return response.data.data;
}

export async function getMyOrderDetail(id: number): Promise<Record<string, unknown>> {
  const response = await api.get<ApiResponse<Record<string, unknown>>>(`/orders/${id}`);
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không tìm thấy đơn hàng.");
  return response.data.data;
}

export async function cancelMyOrder(id: number, reason: string): Promise<void> {
  const response = await api.post<ApiResponse<unknown>>(`/orders/${id}/cancel`, { reason });
  if (!response.data.success) throw new Error(response.data.message || "Không hủy được đơn hàng.");
}

export async function revertOrderToCheckout(id: number): Promise<void> {
  const response = await api.post<ApiResponse<unknown>>(`/orders/${id}/revert-to-cart`);
  if (!response.data.success) throw new Error(response.data.message || "Không thể quay lại trang thanh toán.");
}

export async function requestOrderReturn(id: number, reason: string): Promise<void> {
  const response = await api.post<ApiResponse<unknown>>(`/orders/${id}/returns`, { reason });
  if (!response.data.success) throw new Error(response.data.message || "Không gửi được yêu cầu đổi trả.");
}
