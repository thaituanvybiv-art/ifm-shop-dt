import api, { type ApiResponse } from "./api";

async function get<T>(path: string): Promise<T> {
  const response = await api.get<ApiResponse<T>>(path);
  if (!response.data.success) throw new Error(response.data.message || "Không thể tải dữ liệu quản trị.");
  return response.data.data;
}
async function send<T>(method: "post" | "patch" | "delete", path: string, body?: unknown): Promise<T> {
  const response = await api.request<ApiResponse<T>>({ method, url: path, data: body });
  if (!response.data.success) throw new Error(response.data.message || "Không thể lưu thay đổi.");
  return response.data.data;
}
export const getAdminProducts = () => get<any[]>("/admin/products");
export const getAdminCategories = () => get<any[]>("/admin/categories");
export const getAdminBrands = () => get<any[]>("/admin/brands");
export const getAdminProduct = (id: number | string) => get<any>(`/admin/products/${id}`);
export const createAdminProduct = (body: unknown) => send<{ id: number }>("post", "/admin/products", body);
export const updateAdminProduct = (id: number | string, body: unknown) => send<{ id: number }>("patch", `/admin/products/${id}`, body);
export const deleteAdminProduct = (id: number | string) =>
  send<{ id: number; deleted?: boolean; message?: string }>("delete", `/admin/products/${id}`);
export async function uploadAdminProductImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("image", file);
  const response = await api.post<ApiResponse<{ image_url: string }>>("/admin/uploads/products", formData, {
    headers: { "Content-Type": undefined },
    timeout: 30000,
  });
  if (!response.data.success || !response.data.data?.image_url) throw new Error(response.data.message || "Không tải được ảnh lên.");
  return response.data.data.image_url;
}
export const getAdminOrders = () => get<any[]>("/admin/orders");
export const getAdminOrderDetail = (id: number | string) => get<any>(`/admin/orders/${id}`);
export const updateAdminOrderStatus = (id: number | string, status: string) => send("patch", `/admin/orders/${id}/status`, { status });
export const updateAdminOrderPaymentStatus = (id: number | string, payment_status: string) =>
  send<{ id: number; payment_status: string }>("patch", `/admin/orders/${id}/payment-status`, { payment_status });
export const getAdminUsers = () => get<any[]>("/admin/users");
export const getAdminUserOrders = (id: number | string) => get<any>(`/admin/users/${id}/orders`);
export const updateAdminUserStatus = (id: number, status: string) => send("patch", `/admin/users/${id}/status`, { status });
export const updateAdminUserRole = (id: number, role: string) => send("patch", `/admin/users/${id}/role`, { role });
export const getAdminInventory = () => get<any[]>("/admin/inventory");
export const getAdminInventoryTransactions = () => get<any[]>("/admin/inventory/transactions");
export const adjustAdminInventory = (variant_id: number, quantity_change: number, note: string) => send("post", "/admin/inventory/adjustments", { variant_id, quantity_change, note });
export const getAdminDashboard = () => get<any>("/admin/dashboard");
export const getAdminHomepageProducts = () => get<any[]>("/admin/homepage/products");
export const updateAdminHomepageProduct = (id:number,settings:unknown) => send("patch",`/admin/homepage/products/${id}`,settings);
export const getAdminStocktakes = () => get<any[]>("/admin/stocktakes");
export const createAdminStocktake = (notes?: string) => send<any>("post", "/admin/stocktakes", { notes });
export const getAdminStocktakeItems = (id: number) => get<any[]>(`/admin/stocktakes/${id}/items`);
export const updateAdminStocktakeItem = (id: number, itemId: number, counted_quantity: number) => send("patch", `/admin/stocktakes/${id}/items/${itemId}`, { counted_quantity });
export const completeAdminStocktake = (id: number) => send("post", `/admin/stocktakes/${id}/complete`);
export const getAdminSuppliers = () => get<any[]>("/admin/suppliers");
export const createAdminSupplier = (name: string, code?: string) => send<any>("post", "/admin/suppliers", { name, code });
export const getAdminGoodsReceipts = () => get<any[]>("/admin/goods-receipts");
export const createAdminGoodsReceipt = (body: unknown) => send("post", "/admin/goods-receipts", body);
export const postAdminGoodsReceipt = (id: number) => send("post", `/admin/goods-receipts/${id}/post`);
export const createAdminCategory = (body: unknown) => send("post", "/categories", body);
export const updateAdminCategory = (id: number, body: unknown) => send("patch", `/categories/${id}`, body);
export const deleteAdminCategory = (id: number) => send("delete", `/categories/${id}`);
export const createAdminBrand = (body: unknown) => send("post", "/brands", body);
export const updateAdminBrand = (id: number, body: unknown) => send("patch", `/brands/${id}`, body);
export const deleteAdminBrand = (id: number) => send("delete", `/brands/${id}`);
export const getAdminNews = () => get<any[]>("/admin/news");
export const createAdminNews = (body: unknown) => send<{ id: number; slug: string }>("post", "/admin/news", body);
export const updateAdminNews = (id: number, body: unknown) => send<{ id: number; slug: string }>("patch", `/admin/news/${id}`, body);
export const deleteAdminNews = (id: number) => send<{ id: number }>("delete", `/admin/news/${id}`);
