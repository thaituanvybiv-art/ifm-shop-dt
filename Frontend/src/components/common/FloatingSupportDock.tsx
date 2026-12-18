import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Badge } from "react-bootstrap";
import { useAuth } from "../../hooks/useAuth";
import {
  getCustomerChatSession,
  sendCustomerChatMessage,
  type SupportMessage,
} from "../../services/chatService";
import "./FloatingSupportDock.css";

type DockView = "closed" | "menu" | "chat";

const QUICK_SUGGESTIONS = [
  "Tư vấn chọn điện thoại",
  "Chính sách bảo hành",
  "Hỗ trợ đơn hàng",
] as const;

function formatMsgTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Vừa xong";
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

export default function FloatingSupportDock() {
  const { user } = useAuth();
  const accountScope = user?.id ? `user-${user.id}` : "guest";
  const dockRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [showTop, setShowTop] = useState(false);
  const [view, setView] = useState<DockView>("closed");
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [prevScope, setPrevScope] = useState(accountScope);

  if (prevScope !== accountScope) {
    setPrevScope(accountScope);
    setMessages([]);
    setChatError("");
  }

  useEffect(() => {
    function handleScroll() {
      setShowTop(window.scrollY > 240);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (view === "closed") return;
    function handleClickOutside(event: MouseEvent) {
      if (dockRef.current && !dockRef.current.contains(event.target as Node)) {
        setView("closed");
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === "Escape") setView("closed");
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [view]);

  // Load & poll live messages from backend while chat window is open
  useEffect(() => {
    if (view !== "chat") return;
    let cancelled = false;

    const fetchLatest = () => {
      getCustomerChatSession()
        .then((res) => {
          if (!cancelled) {
            setMessages(res.messages);
            setChatError("");
          }
        })
        .catch(() => {
          // Keep current view quietly on transient polling errors
        });
    };

    fetchLatest();
    const interval = window.setInterval(fetchLatest, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [view, accountScope]);

  useEffect(() => {
    if (view === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, sending, view]);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSend(rawText: string) {
    const text = rawText.trim();
    if (!text || sending) return;

    setInputText("");
    setChatError("");
    setSending(true);
    try {
      const updated = await sendCustomerChatMessage(text);
      setMessages(updated);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Không gửi được tin nhắn.");
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void handleSend(inputText);
  }

  return (
    <div className="support-dock" ref={dockRef} aria-label="Hỗ trợ nhanh và điều hướng">
      {/* MENU LIÊN HỆ */}
      {view === "menu" && (
        <div className="support-popover" role="dialog" aria-label="Liên hệ IFM Shop">
          <div className="support-popover-head">
            <div>
              <strong className="d-block small">Liên hệ IFM Shop</strong>
              <small className="text-secondary" style={{ fontSize: "0.74rem" }}>
                Phục vụ 8:00 – 22:00 mỗi ngày
              </small>
            </div>
            <button
              type="button"
              className="support-popover-close"
              aria-label="Đóng khung liên hệ"
              onClick={() => setView("closed")}
            >
              <i className="bi bi-x-lg" style={{ fontSize: "0.8rem" }} aria-hidden="true" />
            </button>
          </div>

          <div className="support-popover-list">
            <button
              type="button"
              className="support-channel border-0 bg-transparent text-start w-100"
              onClick={() => setView("chat")}
            >
              <span className="support-channel-icon bg-primary-subtle text-primary" aria-hidden="true">
                <i className="bi bi-chat-dots-fill" />
              </span>
              <span className="min-w-0 flex-grow-1">
                <span className="d-flex align-items-center justify-content-between gap-2">
                  <strong className="small lh-sm">Chat với nhân viên</strong>
                  <Badge bg="success" pill style={{ fontSize: "0.64rem" }}>
                    Online
                  </Badge>
                </span>
                <small className="text-secondary d-block">Nhắn trực tiếp tại đây</small>
              </span>
            </button>

            <a href="tel:18006601" className="support-channel">
              <span className="support-channel-icon bg-success-subtle text-success" aria-hidden="true">
                <i className="bi bi-telephone-fill" />
              </span>
              <span className="min-w-0">
                <strong className="d-block small lh-sm">Hotline tư vấn</strong>
                <small className="text-secondary">1800 6601 (Miễn phí)</small>
              </span>
            </a>

            <a href="mailto:support@ifmshop.vn" className="support-channel">
              <span className="support-channel-icon bg-info-subtle text-info" aria-hidden="true">
                <i className="bi bi-envelope-fill" />
              </span>
              <span className="min-w-0">
                <strong className="d-block small lh-sm">Email hỗ trợ</strong>
                <small className="text-secondary">support@ifmshop.vn</small>
              </span>
            </a>

            <Link
              to="/orders"
              className="support-channel"
              onClick={() => setView("closed")}
            >
              <span className="support-channel-icon bg-warning-subtle text-warning" aria-hidden="true">
                <i className="bi bi-receipt" />
              </span>
              <span className="min-w-0">
                <strong className="d-block small lh-sm">Tra cứu đơn hàng</strong>
                <small className="text-secondary">Kiểm tra tiến độ giao hàng</small>
              </span>
            </Link>
          </div>
        </div>
      )}

      {/* KHUNG CHAT VỚI NHÂN VIÊN */}
      {view === "chat" && (
        <div className="support-chat-box" role="dialog" aria-label="Chat với nhân viên IFM Shop">
          <div className="support-chat-head">
            <div className="d-flex align-items-center gap-2 min-w-0">
              <button
                type="button"
                className="support-popover-close text-white"
                aria-label="Quay lại menu liên hệ"
                onClick={() => setView("menu")}
              >
                <i className="bi bi-arrow-left" aria-hidden="true" />
              </button>
              <span className="support-chat-avatar" aria-hidden="true">
                <i className="bi bi-headset" />
              </span>
              <div className="min-w-0">
                <strong className="d-block small lh-sm text-truncate">Nhân viên IFM Shop</strong>
                <small className="d-block" style={{ fontSize: "0.72rem", opacity: 0.9 }}>
                  <span className="support-chat-status-dot" aria-hidden="true" />
                  Đang trực tuyến
                </small>
              </div>
            </div>
            <button
              type="button"
              className="support-popover-close text-white"
              aria-label="Đóng khung chat"
              onClick={() => setView("closed")}
            >
              <i className="bi bi-x-lg" style={{ fontSize: "0.8rem" }} aria-hidden="true" />
            </button>
          </div>

          <div className="support-chat-messages">
            <div className="support-msg support-msg--shop">
              <div>Xin chào! Bạn cần IFM Shop hỗ trợ tư vấn điện thoại, giá bán hay kiểm tra đơn hàng?</div>
              <span className="support-msg-time">IFM Shop</span>
            </div>

            {messages.map((msg) => {
              const isCustomer = msg.sender_type === "customer";
              return (
                <div key={msg.id} className={`support-msg ${isCustomer ? "support-msg--user" : "support-msg--shop"}`}>
                  {!isCustomer && msg.sender_type === "staff" && msg.sender_name && (
                    <div className="fw-semibold mb-1" style={{ fontSize: "0.72rem", color: "var(--ifm-primary, #0071e3)" }}>
                      {msg.sender_name}
                    </div>
                  )}
                  <div>{msg.body}</div>
                  <span className="support-msg-time">{formatMsgTime(msg.created_at)}</span>
                </div>
              );
            })}

            {sending && (
              <div className="support-msg support-msg--shop" aria-live="polite">
                <span className="small text-secondary">Đang gửi tin nhắn...</span>
              </div>
            )}
            {chatError && (
              <div className="small text-danger text-center py-1">{chatError}</div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {messages.length === 0 && (
            <div className="support-quick-replies">
              {QUICK_SUGGESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="support-quick-chip"
                  disabled={sending}
                  onClick={() => void handleSend(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          )}

          <form className="support-chat-form" onSubmit={handleSubmit}>
            <input
              type="text"
              className="support-chat-input"
              placeholder="Nhập tin nhắn cần hỗ trợ..."
              value={inputText}
              disabled={sending}
              onChange={(e) => setInputText(e.target.value)}
            />
            <button
              type="submit"
              className="support-chat-send"
              aria-label="Gửi tin nhắn"
              disabled={sending || !inputText.trim()}
            >
              <i className="bi bi-send-fill" style={{ fontSize: "0.85rem" }} aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      {/* Nút Lên đầu (nằm trên nút Liên hệ, hiện khi cuộn xuống) */}
      <button
        type="button"
        className={`support-top-btn ${showTop ? "is-visible" : ""}`}
        aria-label="Lên đầu trang"
        tabIndex={showTop ? 0 : -1}
        onClick={scrollToTop}
      >
        <i className="bi bi-chevron-up" aria-hidden="true" />
        <span>Lên đầu</span>
      </button>

      {/* Nút Liên hệ (luôn ở góc dưới bên phải) */}
      <button
        type="button"
        className="support-contact-btn"
        aria-expanded={view !== "closed"}
        aria-label="Mở hỗ trợ liên hệ"
        onClick={() => setView((prev) => (prev === "closed" ? "menu" : "closed"))}
      >
        <i className={`bi ${view !== "closed" ? "bi-x-lg" : "bi-headset"}`} aria-hidden="true" />
        <span>Liên hệ</span>
      </button>
    </div>
  );
}
