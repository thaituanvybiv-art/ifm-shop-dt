import api, { type ApiResponse } from "./api";
import type { LoginPayload, RegisterPayload, User } from "../types/user";

export interface AuthResult {
  token: string;
  user: User;
}

export async function register(payload: RegisterPayload): Promise<AuthResult> {
  const response = await api.post<ApiResponse<AuthResult>>("/auth/register", payload);
  if (!response.data.success || !response.data.data?.token) {
    throw new Error(response.data.message || "Không thể tạo tài khoản.");
  }
  return response.data.data;
}

export async function login(payload: LoginPayload): Promise<AuthResult> {
  const response = await api.post<ApiResponse<AuthResult>>("/auth/login", payload);
  if (!response.data.success || !response.data.data?.token) {
    throw new Error(response.data.message || "Không thể đăng nhập.");
  }
  return response.data.data;
}

export async function getMe(): Promise<User> {
  const response = await api.get<ApiResponse<User>>("/auth/me");
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Phiên đăng nhập không còn hợp lệ.");
  }
  return response.data.data;
}

export async function updateMe(payload: Pick<User, "fullName" | "email" | "phone">): Promise<User> {
  const response = await api.patch<ApiResponse<User>>("/auth/me", payload);
  if (!response.data.success || !response.data.data) throw new Error(response.data.message || "Không thể cập nhật tài khoản.");
  return response.data.data;
}
