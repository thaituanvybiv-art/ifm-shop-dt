import axios from "axios";

const configuredBaseUrl = import.meta.env.VITE_API_URL?.trim();
const fallbackHost = typeof window !== "undefined" && window.location.hostname ? window.location.hostname : "localhost";
const baseURL = (configuredBaseUrl || `http://${fallbackHost}:5000/api`).replace(/\/+$/, "");

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

const api = axios.create({
  baseURL,
  timeout: 20000,
  headers: { Accept: "application/json", "Content-Type": "application/json" },
});

const TOKEN_KEY = "ifm_access_token";
const CART_SESSION_KEY = "ifm_cart_session";

function getCartSessionKey(): string {
  if (typeof window === "undefined") return "ifm_guest_session_fallback";
  try {
    const current = window.localStorage.getItem(CART_SESSION_KEY);
    if (current && /^[a-zA-Z0-9_-]{16,100}$/.test(current)) return current;
    const generated = typeof window.crypto?.randomUUID === "function"
      ? window.crypto.randomUUID()
      : `ifm_${Date.now()}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(CART_SESSION_KEY, generated);
    return generated;
  } catch {
    return `ifm_${Date.now()}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
  }
}

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    try {
      const token = window.localStorage.getItem(TOKEN_KEY);
      if (token) config.headers.set("Authorization", `Bearer ${token}`);
    } catch { /* Browser storage may be disabled. */ }
  }
  config.headers.set("x-cart-session", getCartSessionKey());
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const serverMessage = (error.response?.data as { message?: unknown } | undefined)?.message;
      if (typeof serverMessage === "string" && serverMessage.trim()) {
        error.message = serverMessage;
      } else if (!error.response) {
        error.message = "Không kết nối được Backend. Hãy kiểm tra máy chủ và VITE_API_URL.";
      }
    }
    return Promise.reject(error);
  },
);

export function saveAccessToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token);
}
export function clearAccessToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
}
export function getAccessToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

export default api;
