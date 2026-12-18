import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Alert, Badge, Button, Col, Form, InputGroup, Row, Spinner } from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { AdminStat } from "../../../components/admin/AdminUI";
import { useAuth } from "../../../hooks/useAuth";
import {
  assignAdminChatToMe,
  getAdminChatConversations,
  getAdminChatMessages,
  replyAdminChat,
  updateAdminChatStatus,
  type SupportConversation,
  type SupportMessage,
} from "../../../services/chatService";
import "./AdminChatPage.css";

type FilterMode = "all" | "unread" | "open" | "resolved";

const STAFF_QUICK_REPLIES = [
  "Chào bạn, nhân viên IFM Shop hỗ trợ bạn ngay ạ!",
  "Sản phẩm hiện đang còn hàng chính hãng tại IFM Shop ạ.",
  "Bạn cho mình xin mã đơn hàng hoặc số điện thoại để kiểm tra nhanh nhé.",
  "Cảm ơn bạn đã liên hệ IFM Shop! Bạn cần hỗ trợ thêm thông tin gì không ạ?",
] as const;

function formatRoleLabel(role: string | null | undefined): string {
  switch ((role || "").toUpperCase()) {
    case "ADMIN":
      return "Admin";
    case "SALES":
      return "Bán hàng";
    case "WAREHOUSE":
      return "Kho";
    default:
      return "Nhân viên";
  }
}

function formatShortTime(value: string | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

function getInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "K";
}

export default function AdminChatPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<SupportConversation[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeConversation, setActiveConversation] = useState<SupportConversation | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [staffFilter, setStaffFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [draft, setDraft] = useState("");

  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState("");
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Initial load + 5s polling for conversation list
  useEffect(() => {
    let active = true;

    async function fetchList(initial: boolean) {
      if (initial) setLoadingList(true);
      try {
        const list = await getAdminChatConversations();
        if (!active) return;
        setConversations(list);
        setSelectedId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          return list.length > 0 ? list[0].id : null;
        });
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Không tải được danh sách hội thoại.");
      } finally {
        if (active && initial) setLoadingList(false);
      }
    }

    void fetchList(true);
    const intervalId = window.setInterval(() => {
      void fetchList(false);
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [reloadTick]);

  // Load selected conversation messages + 4s polling
  useEffect(() => {
    if (!selectedId) return;
    let active = true;

    async function fetchThread(showSpinner: boolean) {
      if (showSpinner) setLoadingThread(true);
      try {
        const data = await getAdminChatMessages(selectedId!);
        if (!active) return;
        setActiveConversation(data.conversation);
        setMessages(data.messages);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedId
              ? {
                  ...c,
                  unread_count: 0,
                  status: data.conversation.status,
                  assigned_staff_id: data.conversation.assigned_staff_id,
                  assigned_staff_name: data.conversation.assigned_staff_name,
                  last_replied_by_name: data.conversation.last_replied_by_name,
                  participants: data.conversation.participants,
                }
              : c,
          ),
        );
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Không tải được nội dung hội thoại.");
      } finally {
        if (active && showSpinner) setLoadingThread(false);
      }
    }

    void fetchThread(true);
    const intervalId = window.setInterval(() => {
      void fetchThread(false);
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [selectedId]);

  // Auto scroll to newest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, selectedId]);

  const stats = useMemo(() => {
    const total = conversations.length;
    const unread = conversations.filter((c) => Number(c.unread_count) > 0).length;
    const open = conversations.filter((c) => c.status === "open").length;
    const resolved = conversations.filter((c) => c.status === "resolved").length;
    return { total, unread, open, resolved };
  }, [conversations]);

  // Collect all unique staff members who have been assigned or participated across conversations
  const staffOptions = useMemo(() => {
    const map = new Map<number, { id: number; name: string; role: string | null }>();
    for (const c of conversations) {
      if (c.assigned_staff_id && c.assigned_staff_name) {
        map.set(c.assigned_staff_id, {
          id: c.assigned_staff_id,
          name: c.assigned_staff_name,
          role: null,
        });
      }
      for (const p of c.participants ?? []) {
        map.set(p.user_id, { id: p.user_id, name: p.full_name, role: p.role });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [conversations]);

  const filteredConversations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filterMode === "unread" && Number(c.unread_count) <= 0) return false;
      if (filterMode === "open" && c.status !== "open") return false;
      if (filterMode === "resolved" && c.status !== "resolved") return false;

      if (staffFilter === "unassigned") {
        const hasStaff = Boolean(c.assigned_staff_id) || (c.participants?.length ?? 0) > 0;
        if (hasStaff) return false;
      } else if (staffFilter !== "all") {
        const targetId = Number(staffFilter);
        const involved =
          c.assigned_staff_id === targetId ||
          c.last_replied_by_user_id === targetId ||
          (c.participants ?? []).some((p) => p.user_id === targetId);
        if (!involved) return false;
      }

      if (!q) return true;
      const participantNames = (c.participants ?? []).map((p) => p.full_name.toLowerCase()).join(" ");
      return (
        c.customer_name.toLowerCase().includes(q) ||
        (c.customer_email || "").toLowerCase().includes(q) ||
        (c.last_message || "").toLowerCase().includes(q) ||
        (c.assigned_staff_name || "").toLowerCase().includes(q) ||
        participantNames.includes(q)
      );
    });
  }, [conversations, filterMode, staffFilter, searchTerm]);

  async function handleSendReply(text: string) {
    const trimmed = text.trim();
    if (!selectedId || !trimmed || sending) return;
    setSending(true);
    setError("");
    try {
      const { messages: updatedMessages, participants } = await replyAdminChat(selectedId, trimmed);
      setMessages(updatedMessages);
      setDraft("");
      setActiveConversation((prev) =>
        prev
          ? {
              ...prev,
              participants,
              last_replied_by_user_id: user?.id ?? prev.last_replied_by_user_id,
              last_replied_by_name: user?.fullName || prev.last_replied_by_name,
              assigned_staff_id: prev.assigned_staff_id ?? user?.id ?? null,
              assigned_staff_name: prev.assigned_staff_name || user?.fullName || null,
            }
          : prev,
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedId
            ? {
                ...c,
                last_message: trimmed,
                unread_count: 0,
                last_message_at: new Date().toISOString(),
                last_replied_by_user_id: user?.id ?? c.last_replied_by_user_id,
                last_replied_by_name: user?.fullName || c.last_replied_by_name,
                assigned_staff_id: c.assigned_staff_id ?? user?.id ?? null,
                assigned_staff_name: c.assigned_staff_name || user?.fullName || null,
                participants,
              }
            : c,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không gửi được phản hồi.");
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void handleSendReply(draft);
  }

  async function handleAssignToMe() {
    if (!activeConversation || assigning) return;
    setAssigning(true);
    setError("");
    try {
      const res = await assignAdminChatToMe(activeConversation.id);
      setActiveConversation((prev) =>
        prev
          ? {
              ...prev,
              assigned_staff_id: res.assigned_staff_id,
              assigned_staff_name: res.assigned_staff_name,
              participants: res.participants,
            }
          : prev,
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                assigned_staff_id: res.assigned_staff_id,
                assigned_staff_name: res.assigned_staff_name,
                participants: res.participants,
              }
            : c,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không nhận phụ trách hội thoại được.");
    } finally {
      setAssigning(false);
    }
  }

  async function handleToggleStatus() {
    if (!activeConversation || updatingStatus) return;
    const nextStatus = activeConversation.status === "open" ? "resolved" : "open";
    setUpdatingStatus(true);
    setError("");
    try {
      await updateAdminChatStatus(activeConversation.id, nextStatus);
      setActiveConversation((prev) =>
        prev
          ? {
              ...prev,
              status: nextStatus,
              resolved_by_name: nextStatus === "resolved" ? user?.fullName || "Nhân viên" : null,
            }
          : prev,
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                status: nextStatus,
                resolved_by_name: nextStatus === "resolved" ? user?.fullName || "Nhân viên" : null,
              }
            : c,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái hội thoại.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  function handleSelectConversation(id: number) {
    setSelectedId(id);
    setMobileShowThread(true);
  }

  const displayedConversation =
    activeConversation && activeConversation.id === selectedId
      ? activeConversation
      : conversations.find((c) => c.id === selectedId) || null;

  const isAssignedToMe = Boolean(user?.id && displayedConversation?.assigned_staff_id === user.id);

  return (
    <AdminLayout title="Chat khách hàng">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <h4 className="fw-bold mb-1">Hỗ trợ khách hàng trực tuyến</h4>
          <p className="text-body-secondary small mb-0">
            Lưu trữ đầy đủ lịch sử chat trong cơ sở dữ liệu — Admin và nhiều nhân viên có thể theo dõi, phối hợp trả lời cùng lúc.
          </p>
        </div>
        <Button
          variant="outline-primary"
          size="sm"
          className="rounded-pill px-3"
          onClick={() => setReloadTick((n) => n + 1)}
        >
          <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
          Làm mới
        </Button>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="mb-3">
          {error}
        </Alert>
      )}

      <Row className="g-3 mb-4">
        <Col xs={6} lg={3}>
          <AdminStat label="Tổng hội thoại" value={stats.total} icon="bi-chat-dots" tone="primary" />
        </Col>
        <Col xs={6} lg={3}>
          <AdminStat label="Chưa đọc" value={stats.unread} icon="bi-envelope-exclamation" tone="danger" />
        </Col>
        <Col xs={6} lg={3}>
          <AdminStat label="Đang hỗ trợ" value={stats.open} icon="bi-headset" tone="warning" />
        </Col>
        <Col xs={6} lg={3}>
          <AdminStat label="Đã hoàn tất" value={stats.resolved} icon="bi-check2-circle" tone="success" />
        </Col>
      </Row>

      <div className={`admin-chat-shell ${mobileShowThread ? "is-mobile-thread" : ""}`}>
        {/* Left pane: conversation list */}
        <aside className="admin-chat-sidebar" aria-label="Danh sách hội thoại khách hàng">
          <div className="admin-chat-sidebar-head">
            <InputGroup size="sm">
              <InputGroup.Text className="bg-transparent">
                <i className="bi bi-search text-body-secondary" aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                type="search"
                placeholder="Tìm khách, nhân viên, tin nhắn..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </InputGroup>

            <Form.Select
              size="sm"
              className="mt-2"
              aria-label="Lọc theo nhân viên hỗ trợ"
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
            >
              <option value="all">Tất cả nhân viên hỗ trợ</option>
              <option value="unassigned">Chưa có nhân viên trả lời</option>
              {staffOptions.map((st) => (
                <option key={st.id} value={String(st.id)}>
                  {st.name}
                  {st.role ? ` (${formatRoleLabel(st.role)})` : ""}
                </option>
              ))}
            </Form.Select>

            <div className="admin-chat-filter-pills">
              {(
                [
                  { id: "all", label: `Tất cả (${stats.total})` },
                  { id: "unread", label: `Chưa đọc (${stats.unread})` },
                  { id: "open", label: "Đang mở" },
                  { id: "resolved", label: "Đã xong" },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  className={`admin-chat-filter-pill ${filterMode === pill.id ? "is-active" : ""}`}
                  onClick={() => setFilterMode(pill.id)}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          <div className="admin-chat-list">
            {loadingList ? (
              <div className="text-center py-5 text-body-secondary small">
                <Spinner animation="border" size="sm" className="me-2" />
                Đang tải hội thoại...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="text-center py-5 px-3 text-body-secondary small">
                <i className="bi bi-chat-square-text fs-3 d-block mb-2 opacity-50" aria-hidden="true" />
                Chưa có hội thoại nào phù hợp.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                const unread = Number(conv.unread_count) || 0;
                const staffCount = conv.participants?.length ?? 0;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    className={`admin-chat-item ${isSelected ? "is-active" : ""}`}
                    onClick={() => handleSelectConversation(conv.id)}
                  >
                    <span className={`admin-chat-avatar ${conv.status === "resolved" ? "is-resolved" : ""}`}>
                      {getInitial(conv.customer_name)}
                    </span>
                    <div className="admin-chat-item-body">
                      <div className="d-flex align-items-center justify-content-between gap-2">
                        <span className="admin-chat-item-name text-truncate">{conv.customer_name}</span>
                        <span className="admin-chat-item-time">{formatShortTime(conv.last_message_at)}</span>
                      </div>
                      <div className="d-flex align-items-center justify-content-between gap-2 mt-1">
                        <span className="admin-chat-item-preview">
                          {conv.last_message || "Khách hàng vừa mở hội thoại"}
                        </span>
                        {unread > 0 ? (
                          <Badge bg="danger" pill>
                            {unread}
                          </Badge>
                        ) : conv.status === "resolved" ? (
                          <Badge bg="secondary" pill className="fw-normal">
                            Xong
                          </Badge>
                        ) : null}
                      </div>
                      {(conv.assigned_staff_name || staffCount > 0) && (
                        <div className="admin-chat-item-staff text-truncate">
                          <i className="bi bi-person-badge me-1" aria-hidden="true" />
                          {conv.assigned_staff_name || conv.participants?.[0]?.full_name}
                          {staffCount > 1 ? ` +${staffCount - 1} NV khác` : ""}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right pane: active chat thread */}
        <section className="admin-chat-main" aria-label="Nội dung hội thoại">
          {!displayedConversation ? (
            <div className="admin-chat-empty-pane">
              <div className="admin-chat-empty-icon">
                <i className="bi bi-chat-heart" aria-hidden="true" />
              </div>
              <h6 className="fw-semibold text-body-emphasis mb-1">Chọn một hội thoại để bắt đầu</h6>
              <p className="small mb-0">
                Khi khách hàng nhắn tin từ nút Liên hệ ở cửa hàng, hội thoại sẽ xuất hiện tự động tại đây.
              </p>
            </div>
          ) : (
            <>
              <header className="admin-chat-main-head">
                <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      className="d-lg-none rounded-circle"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Quay lại danh sách"
                    >
                      <i className="bi bi-arrow-left" aria-hidden="true" />
                    </Button>
                    <span
                      className={`admin-chat-avatar ${displayedConversation.status === "resolved" ? "is-resolved" : ""}`}
                    >
                      {getInitial(displayedConversation.customer_name)}
                    </span>
                    <div className="min-w-0">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span className="fw-semibold text-truncate">{displayedConversation.customer_name}</span>
                        <Badge bg={displayedConversation.status === "open" ? "success" : "secondary"} pill>
                          {displayedConversation.status === "open" ? "Đang hỗ trợ" : "Đã hoàn tất"}
                        </Badge>
                      </div>
                      <div className="small text-body-secondary text-truncate">
                        {displayedConversation.customer_email || `Khách vãng lai • #${displayedConversation.id}`}
                        {displayedConversation.resolved_by_name && displayedConversation.status === "resolved"
                          ? ` • Đóng bởi ${displayedConversation.resolved_by_name}`
                          : ""}
                      </div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <Button
                      variant={isAssignedToMe ? "primary" : "outline-secondary"}
                      size="sm"
                      className="rounded-pill px-3"
                      disabled={assigning || isAssignedToMe}
                      onClick={() => void handleAssignToMe()}
                    >
                      <i className="bi bi-person-check me-1" aria-hidden="true" />
                      {isAssignedToMe ? "Bạn đang phụ trách" : "Nhận phụ trách"}
                    </Button>
                    <Button
                      variant={displayedConversation.status === "open" ? "outline-success" : "outline-primary"}
                      size="sm"
                      className="rounded-pill px-3"
                      disabled={updatingStatus}
                      onClick={() => void handleToggleStatus()}
                    >
                      <i
                        className={`bi ${displayedConversation.status === "open" ? "bi-check2-circle" : "bi-arrow-counterclockwise"} me-1`}
                        aria-hidden="true"
                      />
                      {displayedConversation.status === "open" ? "Đánh dấu đã xong" : "Mở lại hỗ trợ"}
                    </Button>
                  </div>
                </div>

                <div className="admin-chat-participants-bar">
                  <span className="fw-semibold">
                    <i className="bi bi-people me-1" aria-hidden="true" />
                    Nhân viên tham gia:
                  </span>
                  {displayedConversation.participants && displayedConversation.participants.length > 0 ? (
                    displayedConversation.participants.map((p) => (
                      <span key={p.user_id} className="admin-chat-staff-chip">
                        <span>{p.full_name}</span>
                        <span className="admin-chat-role-tag">{formatRoleLabel(p.role)}</span>
                        {p.reply_count > 0 && <span className="text-body-secondary">({p.reply_count} tin)</span>}
                      </span>
                    ))
                  ) : (
                    <span>Chưa có nhân viên trả lời — bất kỳ nhân viên nào cũng có thể nhắn hỗ trợ ngay</span>
                  )}
                </div>
              </header>

              <div className="admin-chat-messages">
                {loadingThread && messages.length === 0 ? (
                  <div className="text-center py-5 text-body-secondary small">
                    <Spinner animation="border" size="sm" className="me-2" />
                    Đang tải tin nhắn...
                  </div>
                ) : (
                  messages.map((msg) => {
                    const rowClass =
                      msg.sender_type === "customer"
                        ? "is-customer"
                        : msg.sender_type === "bot"
                          ? "is-bot"
                          : "is-staff";
                    const senderLabel =
                      msg.sender_type === "customer"
                        ? msg.sender_name || displayedConversation.customer_name
                        : msg.sender_type === "bot"
                          ? "Tin nhắn tự động • IFM Shop"
                          : `${msg.sender_name || "Nhân viên IFM Shop"} (${formatRoleLabel(msg.sender_role)})`;
                    return (
                      <div key={msg.id} className={`admin-chat-msg-row ${rowClass}`}>
                        <div className="admin-chat-msg-meta">
                          {senderLabel} · {formatShortTime(msg.created_at)}
                        </div>
                        <div className="admin-chat-bubble">{msg.body}</div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <div className="admin-chat-composer">
                <div className="admin-chat-quick-replies">
                  {STAFF_QUICK_REPLIES.map((template) => (
                    <button
                      key={template}
                      type="button"
                      className="admin-chat-quick-chip"
                      onClick={() => setDraft(template)}
                    >
                      {template}
                    </button>
                  ))}
                </div>

                <Form onSubmit={handleSubmit}>
                  <InputGroup>
                    <Form.Control
                      type="text"
                      placeholder={`Trả lời ${displayedConversation.customer_name} với tư cách ${user?.fullName || "nhân viên"}...`}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      disabled={sending}
                      maxLength={2000}
                    />
                    <Button type="submit" variant="primary" disabled={sending || !draft.trim()}>
                      {sending ? (
                        <Spinner animation="border" size="sm" />
                      ) : (
                        <>
                          <i className="bi bi-send-fill me-1" aria-hidden="true" />
                          Gửi
                        </>
                      )}
                    </Button>
                  </InputGroup>
                </Form>
              </div>
            </>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
