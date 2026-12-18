import api, { type ApiResponse } from "./api";

export interface PaymentMethod {
  code: "cod" | "bank_transfer";
  name: string;
  description: string;
  enabled: boolean;
}

export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  const response = await api.get<ApiResponse<PaymentMethod[]>>("/payments/methods");
  if (!response.data.success || !Array.isArray(response.data.data)) throw new Error(response.data.message || "Không thể tải phương thức thanh toán.");
  return response.data.data;
}
