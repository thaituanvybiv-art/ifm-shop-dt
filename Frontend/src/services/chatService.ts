import api, { type ApiResponse } from "./api";

export interface SupportMessage {
  id: number;
  sender_type: "customer" | "staff" | "bot";
  sender_user_id?: number | null;
  sender_role?: string | null;
  sender_name: string | null;
  body: string;
  created_at: string;
}

export interface SupportParticipant {
  user_id: number;
  full_name: string;
  email: string | null;
  role: string | null;
  reply_count: number;
  last_replied_at: string | null;
}

export interface SupportConversation {
  id: number;
  session_key: string;
  user_id?: number | null;
  customer_name: string;
  customer_email: string | null;
  status: "open" | "resolved";
  assigned_staff_id?: number | null;
  assigned_staff_name?: string | null;
  last_replied_by_user_id?: number | null;
  last_replied_by_name?: string | null;
  resolved_by_user_id?: number | null;
  resolved_by_name?: string | null;
  resolved_at?: string | null;
  unread_count: number;
  last_message_at: string;
  last_message?: string | null;
  message_count?: number;
  participants?: SupportParticipant[];
}

const CHAT_SESSION_STORAGE_KEY = "ifm_chat_session";

export function getOrCreateChatSessionKey(): string {
  try {
    const existing = window.localStorage.getItem(CHAT_SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,100}$/.test(existing)) return existing;
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    const created = `chat_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
    window.localStorage.setItem(CHAT_SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return "chat_default_session_01";
  }
}

export async function getCustomerChatSession(): Promise<{
  conversation: SupportConversation | null;
  messages: SupportMessage[];
}> {
  const response = await api.get<ApiResponse<{ conversation: SupportConversation | null; messages: SupportMessage[] }>>(
    "/chat/session",
    { headers: { "x-chat-session": getOrCreateChatSessionKey() } },
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Không tải được hội thoại.");
  }
  return response.data.data;
}

export async function sendCustomerChatMessage(body: string): Promise<SupportMessage[]> {
  const response = await api.post<ApiResponse<{ conversation_id: number; messages: SupportMessage[] }>>(
    "/chat/messages",
    { body },
    { headers: { "x-chat-session": getOrCreateChatSessionKey() } },
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Không gửi được tin nhắn.");
  }
  return response.data.data.messages;
}

export async function getAdminChatConversations(): Promise<SupportConversation[]> {
  const response = await api.get<ApiResponse<SupportConversation[]>>("/chat/admin/conversations");
  if (!response.data.success || !Array.isArray(response.data.data)) {
    throw new Error(response.data.message || "Không tải được danh sách hội thoại.");
  }
  return response.data.data;
}

export async function getAdminChatMessages(conversationId: number): Promise<{
  conversation: SupportConversation;
  messages: SupportMessage[];
}> {
  const response = await api.get<ApiResponse<{ conversation: SupportConversation; messages: SupportMessage[] }>>(
    `/chat/admin/conversations/${conversationId}/messages`,
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Không tải được tin nhắn.");
  }
  return response.data.data;
}

export async function replyAdminChat(
  conversationId: number,
  body: string,
): Promise<{ messages: SupportMessage[]; participants: SupportParticipant[] }> {
  const response = await api.post<ApiResponse<{ messages: SupportMessage[]; participants?: SupportParticipant[] }>>(
    `/chat/admin/conversations/${conversationId}/reply`,
    { body },
  );
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Không gửi được phản hồi.");
  }
  return {
    messages: response.data.data.messages,
    participants: response.data.data.participants ?? [],
  };
}

export async function assignAdminChatToMe(conversationId: number): Promise<{
  assigned_staff_id: number;
  assigned_staff_name: string;
  participants: SupportParticipant[];
}> {
  const response = await api.patch<
    ApiResponse<{ assigned_staff_id: number; assigned_staff_name: string; participants?: SupportParticipant[] }>
  >(`/chat/admin/conversations/${conversationId}/assign`);
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.message || "Không nhận phụ trách hội thoại được.");
  }
  return {
    assigned_staff_id: response.data.data.assigned_staff_id,
    assigned_staff_name: response.data.data.assigned_staff_name,
    participants: response.data.data.participants ?? [],
  };
}

export async function updateAdminChatStatus(conversationId: number, status: "open" | "resolved"): Promise<void> {
  const response = await api.patch<ApiResponse<unknown>>(
    `/chat/admin/conversations/${conversationId}/status`,
    { status },
  );
  if (!response.data.success) {
    throw new Error(response.data.message || "Không cập nhật được trạng thái hội thoại.");
  }
}
