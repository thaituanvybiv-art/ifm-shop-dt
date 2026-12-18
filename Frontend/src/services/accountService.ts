import api, { type ApiResponse } from "./api";

export interface CustomerAddress {
  id: number;
  recipient_name: string;
  phone: string;
  address_line: string;
  ward: string | null;
  district: string | null;
  province: string;
  is_default: boolean;
}

export type CustomerAddressInput = Omit<CustomerAddress, "id">;

async function checked<T>(promise: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  const response = await promise;
  if (!response.data.success) throw new Error(response.data.message || "Không thể lưu thông tin.");
  return response.data.data;
}

export const getCustomerAddresses = () => checked(api.get<ApiResponse<CustomerAddress[]>>("/account/addresses"));
export const createCustomerAddress = (body: CustomerAddressInput) => checked(api.post<ApiResponse<CustomerAddress>>("/account/addresses", body));
export const updateCustomerAddress = (id: number, body: CustomerAddressInput) => checked(api.patch<ApiResponse<CustomerAddress>>(`/account/addresses/${id}`, body));
export const setDefaultCustomerAddress = (id: number) => checked(api.post<ApiResponse<{ id: number; is_default: boolean }>>(`/account/addresses/${id}/default`));
export const deleteCustomerAddress = (id: number) => checked(api.delete<ApiResponse<{ id: number }>>(`/account/addresses/${id}`));
