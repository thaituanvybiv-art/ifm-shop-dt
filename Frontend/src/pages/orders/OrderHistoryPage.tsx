import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, Button, Col, Container, Form, InputGroup, Modal, Placeholder, Row, Spinner } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { cancelMyOrder, getMyOrders, requestOrderReturn } from "../../services/orderService";
import type { OrderSummary } from "../../services/orderService";
import { formatPrice } from "../../utils/formatPrice";
import "../account/AccountPage.css";

type HistoryFilter = "all" | "pending" | "processing" | "delivered" | "issues";

const STATUS_META: Record<string, { label: string; tone: string }> = {
  pending: { label: "Chờ xác nhận", tone: "warning" },
  confirmed: { label: "Đã xác nhận", tone: "primary" },
  preparing: { label: "Đang chuẩn bị", tone: "info" },
  shipping: { label: "Đang giao", tone: "info" },
  delivered: { label: "Đã giao", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "danger" },
  return_requested: { label: "Yêu cầu đổi trả", tone: "warning" },
  returned: { label: "Đã trả hàng", tone: "secondary" },
};

const PAYMENT_META: Record<string, { label: string; tone: string }> = {
  paid: { label: "Đã thanh toán", tone: "success" },
  unpaid: { label: "Chưa thanh toán", tone: "warning" },
  pending: { label: "Chờ thanh toán", tone: "warning" },
  refunded: { label: "Đã hoàn tiền", tone: "secondary" },
  failed: { label: "Thất bại", tone: "danger" },
};

const CANCEL_REASONS = [
  "Muốn thay đổi sản phẩm / phiên bản",
  "Muốn đổi địa chỉ hoặc số điện thoại nhận hàng",
  "Đặt nhầm đơn hàng",
  "Thay đổi nhu cầu / không muốn mua nữa",
  "Lý do khác",
] as const;

export default function OrderHistoryPage() {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filters
  const [filterMode, setFilterMode] = useState<HistoryFilter>("all");
  const [query, setQuery] = useState("");

  // Modals
  const [cancelTarget, setCancelTarget] = useState<OrderSummary | null>(null);
  const [cancelPreset, setCancelPreset] = useState<string>(CANCEL_REASONS[0]);
  const [cancelCustomReason, setCancelCustomReason] = useState("");
  const [returnTarget, setReturnTarget] = useState<OrderSummary | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyOrders()
      .then((list) => {
        if (!cancelled) {
          setOrders(list);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Không tải được danh sách đơn hàng.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  function refreshOrders() {
    setLoading(true);
    setError("");
    setReloadTick((t) => t + 1);
  }

  async function confirmCancel(event: FormEvent) {
    event.preventDefault();
    if (!cancelTarget) return;
    const finalReason =
      cancelPreset === "Lý do khác"
        ? cancelCustomReason.trim()
        : cancelCustomReason.trim()
          ? `${cancelPreset} — ${cancelCustomReason.trim()}`
          : cancelPreset;
    if (finalReason.length < 5) {
      setError("Vui lòng chọn hoặc nhập lý do hủy đơn (ít nhất 5 ký tự).");
      return;
    }
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await cancelMyOrder(cancelTarget.id, finalReason);
      setNotice(`Đã hủy đơn hàng ${cancelTarget.order_no}.`);
      setCancelTarget(null);
      setCancelPreset(CANCEL_REASONS[0]);
      setCancelCustomReason("");
      refreshOrders();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không hủy được đơn hàng.");
      setCancelTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitReturn(event: FormEvent) {
    event.preventDefault();
    if (!returnTarget) return;
    const reason = returnReason.trim();
    if (reason.length < 5) {
      setError("Vui lòng nhập lý do đổi trả ít nhất 5 ký tự.");
      return;
    }
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await requestOrderReturn(returnTarget.id, reason);
      setNotice(`Đã gửi yêu cầu đổi trả cho đơn ${returnTarget.order_no}.`);
      setReturnTarget(null);
      setReturnReason("");
      refreshOrders();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không gửi được yêu cầu đổi trả.");
      setReturnTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  const stats = useMemo(() => {
    const total = orders.length;
    const pending = orders.filter((o) => o.status === "pending").length;
    const processing = orders.filter((o) => ["confirmed", "preparing", "shipping"].includes(o.status)).length;
    const delivered = orders.filter((o) => o.status === "delivered").length;
    const issues = orders.filter((o) => ["cancelled", "returned", "return_requested"].includes(o.status)).length;
    const totalSpent = orders
      .filter((o) => !["cancelled", "returned"].includes(o.status))
      .reduce((sum, o) => sum + Number(o.total ?? 0), 0);
    return { total, pending, processing, delivered, issues, totalSpent };
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (filterMode === "pending" && order.status !== "pending") return false;
      if (filterMode === "processing" && !["confirmed", "preparing", "shipping"].includes(order.status)) return false;
      if (filterMode === "delivered" && order.status !== "delivered") return false;
      if (filterMode === "issues" && !["cancelled", "returned", "return_requested"].includes(order.status)) return false;
      if (q && !order.order_no.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, filterMode, query]);

  return (
    <MainLayout>
      <main className="account-page py-4 py-lg-5">
        <Container>
          {/* BREADCRUMB & HEADER */}
          <nav aria-label="breadcrumb" className="mb-3">
            <ol className="breadcrumb small mb-0">
              <li className="breadcrumb-item">
                <Link to="/" className="text-decoration-none">Trang chủ</Link>
              </li>
              <li className="breadcrumb-item">
                <Link to="/account" className="text-decoration-none">Tài khoản</Link>
              </li>
              <li className="breadcrumb-item active" aria-current="page">Lịch sử đơn hàng</li>
            </ol>
          </nav>

          <section className="account-hero mb-4">
            <Row className="align-items-center g-3">
              <Col xs={12} lg>
                <span className="small text-primary fw-bold text-uppercase d-block mb-1">
                  <i className="bi bi-receipt me-2" aria-hidden="true" />
                  Đơn mua của tôi
                </span>
                <h1 className="h2 fw-bold mb-1">Lịch sử đơn hàng</h1>
                <p className="text-secondary mb-0">
                  Theo dõi trạng thái giao hàng, xem chi tiết sản phẩm đã mua hoặc gửi yêu cầu hỗ trợ.
                </p>
              </Col>

              <Col xs={12} lg="auto">
                <div className="d-flex flex-wrap gap-2">
                  <Link to="/account" className="btn btn-outline-secondary apple-btn-pill px-3">
                    <i className="bi bi-arrow-left me-2" aria-hidden="true" />
                    Quay lại tài khoản
                  </Link>
                  <Link to="/products" className="btn btn-primary apple-btn-pill px-4">
                    <i className="bi bi-bag-plus me-2" aria-hidden="true" />
                    Mua sắm thêm
                  </Link>
                </div>
              </Col>
            </Row>

            {/* SUMMARY PILLS */}
            <div className="d-flex flex-wrap gap-2 mt-4 pt-3 border-top">
              <div className="account-stat-pill">
                <div className="account-stat-value">{loading ? "…" : stats.total}</div>
                <div className="account-stat-label">Tổng đơn hàng</div>
              </div>
              <div className="account-stat-pill">
                <div className="account-stat-value text-warning">{loading ? "…" : stats.pending + stats.processing}</div>
                <div className="account-stat-label">Đang xử lý</div>
              </div>
              <div className="account-stat-pill">
                <div className="account-stat-value text-success">{loading ? "…" : stats.delivered}</div>
                <div className="account-stat-label">Đã giao</div>
              </div>
              <div className="account-stat-pill">
                <div className="account-stat-value text-primary">{loading ? "…" : formatPrice(stats.totalSpent)}</div>
                <div className="account-stat-label">Tổng chi tiêu</div>
              </div>
            </div>
          </section>

          {notice && (
            <Alert variant="success" dismissible onClose={() => setNotice("")} className="rounded-4 mb-4">
              <i className="bi bi-check-circle me-2" aria-hidden="true" />
              {notice}
            </Alert>
          )}
          {error && (
            <Alert variant="danger" dismissible onClose={() => setError("")} className="rounded-4 mb-4">
              <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
              {error}
            </Alert>
          )}

          {/* FILTER & LIST CARD */}
          <section className="account-card">
            <div className="account-card-header">
              <Row className="g-3 align-items-center justify-content-between">
                <Col xs={12} lg="auto">
                  <div className="d-flex flex-wrap gap-2">
                    {(
                      [
                        { id: "all", label: "Tất cả", count: stats.total },
                        { id: "pending", label: "Chờ xác nhận", count: stats.pending },
                        { id: "processing", label: "Đang xử lý", count: stats.processing },
                        { id: "delivered", label: "Đã giao", count: stats.delivered },
                        { id: "issues", label: "Hủy / Đổi trả", count: stats.issues },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className={`btn btn-sm apple-btn-pill px-3 ${filterMode === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => setFilterMode(tab.id)}
                      >
                        {tab.label} <span className="ms-1 opacity-75">{tab.count}</span>
                      </button>
                    ))}
                  </div>
                </Col>

                <Col xs={12} lg={4}>
                  <InputGroup size="sm">
                    <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                      <i className="bi bi-search" aria-hidden="true" />
                    </InputGroup.Text>
                    <Form.Control
                      type="search"
                      placeholder="Tìm theo mã đơn hàng (IFM-...)..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="border-start-0"
                    />
                  </InputGroup>
                </Col>
              </Row>
            </div>

            <div className="p-4">
              {loading ? (
                <Placeholder animation="glow">
                  <Placeholder xs={12} className="mb-3 rounded-4" style={{ height: 90 }} />
                  <Placeholder xs={12} className="mb-3 rounded-4" style={{ height: 90 }} />
                  <Placeholder xs={12} className="rounded-4" style={{ height: 90 }} />
                </Placeholder>
              ) : visibleOrders.length === 0 ? (
                <div className="text-center py-5">
                  <i className="bi bi-bag fs-1 text-secondary d-block mb-2" aria-hidden="true" />
                  <h2 className="h6 fw-bold mb-1">
                    {orders.length === 0 ? "Bạn chưa có đơn hàng nào" : "Không tìm thấy đơn hàng phù hợp"}
                  </h2>
                  <p className="small text-secondary mb-3">
                    {orders.length === 0
                      ? "Hãy khám phá các mẫu điện thoại chính hãng và đặt đơn đầu tiên ngay hôm nay."
                      : "Thử chọn trạng thái khác hoặc xóa từ khóa tìm kiếm."}
                  </p>
                  {orders.length === 0 ? (
                    <Link to="/products" className="btn btn-primary apple-btn-pill px-4">
                      Mua sắm ngay
                    </Link>
                  ) : (
                    <Button
                      type="button"
                      variant="outline-secondary"
                      className="apple-btn-pill px-4"
                      onClick={() => {
                        setFilterMode("all");
                        setQuery("");
                      }}
                    >
                      Xem tất cả đơn hàng
                    </Button>
                  )}
                </div>
              ) : (
                <div className="d-grid gap-3">
                  {visibleOrders.map((order) => {
                    const st = STATUS_META[order.status] ?? { label: order.status, tone: "secondary" };
                    const pay = PAYMENT_META[order.payment_status] ?? { label: order.payment_status, tone: "secondary" };
                    return (
                      <article key={order.id} className="account-order-card">
                        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <Link to={`/orders/${order.id}`} className="fw-bold fs-6 text-decoration-none">
                                {order.order_no}
                              </Link>
                              <Badge bg={`${st.tone}-subtle`} text={st.tone} pill className="px-3 py-1">
                                {st.label}
                              </Badge>
                              <Badge bg={`${pay.tone}-subtle`} text={pay.tone} pill className="px-3 py-1">
                                {pay.label}
                              </Badge>
                            </div>
                            <small className="text-secondary">
                              <i className="bi bi-calendar3 me-1" aria-hidden="true" />
                              Ngày đặt: {new Date(order.created_at).toLocaleString("vi-VN")}
                            </small>
                          </div>

                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <div className="text-start text-sm-end me-2">
                              <small className="text-secondary d-block">Tổng thanh toán</small>
                              <span className="account-money text-primary fs-6">
                                {formatPrice(order.total)}
                              </span>
                            </div>

                            <Link
                              to={`/orders/${order.id}`}
                              className="btn btn-sm btn-primary apple-btn-pill px-3"
                            >
                              <i className="bi bi-eye me-1" aria-hidden="true" />
                              Chi tiết
                            </Link>

                            {order.status === "pending" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline-danger"
                                className="apple-btn-pill px-3"
                                onClick={() => setCancelTarget(order)}
                              >
                                Hủy đơn
                              </Button>
                            )}

                            {order.status === "delivered" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline-secondary"
                                className="apple-btn-pill px-3"
                                onClick={() => {
                                  setReturnTarget(order);
                                  setReturnReason("");
                                }}
                              >
                                Đổi trả
                              </Button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </Container>
      </main>

      {/* CANCEL ORDER MODAL */}
      <Modal
        show={Boolean(cancelTarget)}
        onHide={() => {
          if (!submitting) setCancelTarget(null);
        }}
        centered
      >
        <Form onSubmit={confirmCancel}>
          <Modal.Header closeButton={!submitting}>
            <Modal.Title className="h6 fw-bold">
              <i className="bi bi-x-circle text-danger me-2" aria-hidden="true" />
              Hủy đơn hàng {cancelTarget?.order_no}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p className="small text-secondary mb-3">
              Vui lòng cho IFM Shop biết lý do bạn muốn hủy đơn hàng này:
            </p>
            <div className="d-grid gap-2 mb-3">
              {CANCEL_REASONS.map((reason) => (
                <Form.Check
                  key={reason}
                  type="radio"
                  id={`hist-cancel-${reason}`}
                  name="histCancelReason"
                  label={<span className="small">{reason}</span>}
                  checked={cancelPreset === reason}
                  onChange={() => setCancelPreset(reason)}
                />
              ))}
            </div>
            <Form.Label htmlFor="hist-cancel-note" className="small fw-semibold">
              {cancelPreset === "Lý do khác" ? (
                <>
                  Nhập lý do hủy <span className="text-danger">*</span>
                </>
              ) : (
                "Ghi chú thêm (tùy chọn)"
              )}
            </Form.Label>
            <Form.Control
              id="hist-cancel-note"
              as="textarea"
              rows={2}
              required={cancelPreset === "Lý do khác"}
              minLength={cancelPreset === "Lý do khác" ? 5 : undefined}
              maxLength={400}
              placeholder="Nhập thêm chi tiết nếu cần..."
              value={cancelCustomReason}
              onChange={(e) => setCancelCustomReason(e.target.value)}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              disabled={submitting}
              onClick={() => setCancelTarget(null)}
            >
              Giữ lại đơn
            </Button>
            <Button
              type="submit"
              variant="danger"
              className="apple-btn-pill px-4"
              disabled={submitting}
            >
              {submitting ? <Spinner animation="border" size="sm" /> : "Xác nhận hủy"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* RETURN REQUEST MODAL */}
      <Modal
        show={Boolean(returnTarget)}
        onHide={() => {
          if (!submitting) setReturnTarget(null);
        }}
        centered
      >
        <Form onSubmit={submitReturn}>
          <Modal.Header closeButton={!submitting}>
            <Modal.Title className="h6 fw-bold">
              <i className="bi bi-arrow-return-left text-primary me-2" aria-hidden="true" />
              Yêu cầu đổi trả đơn {returnTarget?.order_no}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form.Label htmlFor="return-reason" className="small fw-semibold">
              Lý do đổi trả <span className="text-danger">*</span>
            </Form.Label>
            <Form.Control
              id="return-reason"
              as="textarea"
              rows={3}
              required
              minLength={5}
              maxLength={500}
              placeholder="Mô tả chi tiết tình trạng sản phẩm hoặc lý do muốn đổi trả..."
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              disabled={submitting}
              onClick={() => setReturnTarget(null)}
            >
              Đóng
            </Button>
            <Button type="submit" variant="primary" className="apple-btn-pill px-4" disabled={submitting}>
              {submitting ? <Spinner animation="border" size="sm" /> : "Gửi yêu cầu"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </MainLayout>
  );
}
