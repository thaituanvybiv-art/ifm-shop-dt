import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { Alert, Badge, Button, Col, Container, Form, Modal, Placeholder, Row, Spinner, Table } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { cancelMyOrder, getMyOrderDetail, requestOrderReturn } from "../../services/orderService";
import { formatPrice } from "../../utils/formatPrice";
import { resolveImageUrl } from "../../utils/imageUrl";
import { buildVietQrUrl, VIETQR_CONFIG } from "../../config/paymentConfig";
import "../account/AccountPage.css";

interface OrderDetailItem {
  product_id?: number;
  product_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  variant_description?: string | null;
  image_url?: string | null;
}

interface OrderHistoryItem {
  id: number;
  previous_status: string | null;
  new_status: string;
  note: string | null;
  created_at: string;
}

interface OrderDetail {
  id: number;
  order_no: string;
  customer_name?: string;
  customer_email?: string | null;
  customer_phone?: string | null;
  address_line?: string | null;
  ward?: string | null;
  district?: string | null;
  province?: string | null;
  subtotal?: number;
  discount_amount?: number;
  shipping_fee?: number;
  total: number;
  status: string;
  payment_status?: string;
  customer_note?: string | null;
  created_at?: string;
  items: OrderDetailItem[];
  history?: OrderHistoryItem[];
}

const CANCEL_REASONS = [
  "Muốn thay đổi sản phẩm / phiên bản",
  "Muốn đổi địa chỉ hoặc số điện thoại nhận hàng",
  "Đặt nhầm đơn hàng",
  "Thay đổi nhu cầu / không muốn mua nữa",
  "Lý do khác",
] as const;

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

const FLOW_STEPS = [
  { key: "pending", label: "Chờ xác nhận", icon: "bi-clock" },
  { key: "confirmed", label: "Đã xác nhận", icon: "bi-check-circle" },
  { key: "preparing", label: "Chuẩn bị hàng", icon: "bi-box-seam" },
  { key: "shipping", label: "Đang giao", icon: "bi-truck" },
  { key: "delivered", label: "Đã giao", icon: "bi-house-check" },
] as const;

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const parsedId = Number(orderId);
  const validId = Number.isSafeInteger(parsedId) && parsedId > 0;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(validId);
  const [error, setError] = useState(validId ? "" : "Mã đơn hàng không hợp lệ.");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Modals
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelPreset, setCancelPreset] = useState<string>(CANCEL_REASONS[0]);
  const [cancelCustomReason, setCancelCustomReason] = useState("");
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!validId) return;
    let cancelled = false;
    getMyOrderDetail(parsedId)
      .then((data) => {
        if (!cancelled) {
          setOrder(data as unknown as OrderDetail);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Không tải được chi tiết đơn hàng.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [parsedId, validId, reloadTick]);

  function reloadOrder() {
    setLoading(true);
    setReloadTick((t) => t + 1);
  }

  async function confirmCancel(event: FormEvent) {
    event.preventDefault();
    if (!order) return;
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
      await cancelMyOrder(order.id, finalReason);
      setNotice("Đơn hàng đã được hủy thành công.");
      setCancelOpen(false);
      setCancelPreset(CANCEL_REASONS[0]);
      setCancelCustomReason("");
      reloadOrder();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không hủy được đơn hàng.");
      setCancelOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function submitReturn(event: FormEvent) {
    event.preventDefault();
    if (!order) return;
    const reason = returnReason.trim();
    if (reason.length < 5) {
      setError("Vui lòng nhập lý do đổi trả ít nhất 5 ký tự.");
      return;
    }
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await requestOrderReturn(order.id, reason);
      setNotice("Đã gửi yêu cầu đổi trả tới IFM Shop.");
      setReturnOpen(false);
      setReturnReason("");
      reloadOrder();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không gửi được yêu cầu đổi trả.");
      setReturnOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  const statusMeta = order ? STATUS_META[order.status] ?? { label: order.status, tone: "secondary" } : null;
  const payMeta = order?.payment_status
    ? PAYMENT_META[order.payment_status] ?? { label: order.payment_status, tone: "secondary" }
    : null;
  const currentStepIdx = order ? FLOW_STEPS.findIndex((s) => s.key === order.status) : -1;
  const shippingAddress = order
    ? [order.address_line, order.ward, order.district, order.province].filter(Boolean).join(", ")
    : "";
  const canShowQr = Boolean(
    order &&
      order.payment_status === "pending" &&
      !["cancelled", "returned"].includes(order.status),
  );
  const cancelHistoryNote = order?.history?.find((h) => h.new_status === "cancelled")?.note ?? "";

  return (
    <MainLayout>
      <main className="account-page py-4 py-lg-5">
        <Container>
          {/* BREADCRUMB */}
          <nav aria-label="breadcrumb" className="mb-3">
            <ol className="breadcrumb small mb-0">
              <li className="breadcrumb-item">
                <Link to="/" className="text-decoration-none">Trang chủ</Link>
              </li>
              <li className="breadcrumb-item">
                <Link to="/account" className="text-decoration-none">Tài khoản</Link>
              </li>
              <li className="breadcrumb-item">
                <Link to="/orders" className="text-decoration-none">Lịch sử đơn hàng</Link>
              </li>
              <li className="breadcrumb-item active" aria-current="page">
                {order?.order_no ?? `Đơn #${orderId ?? ""}`}
              </li>
            </ol>
          </nav>

          {/* TOP NAVIGATION BAR */}
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div className="d-flex flex-wrap gap-2">
              <Link to="/orders" className="btn btn-sm btn-outline-secondary apple-btn-pill px-3">
                <i className="bi bi-arrow-left me-1" aria-hidden="true" />
                Lịch sử đơn hàng
              </Link>
              <Link to="/account" className="btn btn-sm btn-outline-primary apple-btn-pill px-3">
                <i className="bi bi-person-circle me-1" aria-hidden="true" />
                Quay lại tài khoản
              </Link>
            </div>

            {order && (
              <div className="d-flex flex-wrap gap-2">
                {canShowQr && (
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    className="apple-btn-pill px-3"
                    onClick={() => setQrModalOpen(true)}
                  >
                    <i className="bi bi-qr-code-scan me-1" aria-hidden="true" />
                    Quét mã QR thanh toán
                  </Button>
                )}
                {order.status === "pending" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline-danger"
                    className="apple-btn-pill px-3"
                    onClick={() => setCancelOpen(true)}
                  >
                    Hủy đơn hàng
                  </Button>
                )}
                {order.status === "delivered" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline-secondary"
                    className="apple-btn-pill px-3"
                    onClick={() => setReturnOpen(true)}
                  >
                    Yêu cầu đổi trả
                  </Button>
                )}
              </div>
            )}
          </div>

          {notice && (
            <Alert variant="success" dismissible onClose={() => setNotice("")} className="rounded-4 mb-4">
              <i className="bi bi-check-circle me-2" aria-hidden="true" />
              {notice}
            </Alert>
          )}
          {error && (
            <Alert variant="danger" className="rounded-4 mb-4">
              <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
              {error}
            </Alert>
          )}

          {loading ? (
            <section className="account-card p-4">
              <Placeholder animation="glow">
                <Placeholder xs={5} className="mb-3 rounded" style={{ height: 30 }} />
                <Placeholder xs={12} className="mb-3 rounded-4" style={{ height: 90 }} />
                <Placeholder xs={12} className="rounded-4" style={{ height: 140 }} />
              </Placeholder>
            </section>
          ) : order ? (
            <div className="d-grid gap-4">
              {/* ORDER HEADER & STATUS TRACKER */}
              <section className="account-hero">
                <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
                  <div>
                    <small className="text-secondary d-block">Mã đơn hàng</small>
                    <h1 className="h3 fw-bold mb-1">{order.order_no}</h1>
                    {order.created_at && (
                      <small className="text-secondary">
                        <i className="bi bi-calendar3 me-1" aria-hidden="true" />
                        Đặt lúc: {new Date(order.created_at).toLocaleString("vi-VN")}
                      </small>
                    )}
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    {statusMeta && (
                      <Badge bg={`${statusMeta.tone}-subtle`} text={statusMeta.tone} pill className="px-3 py-2 fs-6">
                        {statusMeta.label}
                      </Badge>
                    )}
                    {payMeta && (
                      <Badge bg={`${payMeta.tone}-subtle`} text={payMeta.tone} pill className="px-3 py-2 fs-6">
                        {payMeta.label}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* CANCELLATION REASON BANNER */}
                {order.status === "cancelled" && cancelHistoryNote && (
                  <Alert variant="danger" className="rounded-4 mt-4 mb-0 small">
                    <i className="bi bi-info-circle me-2" aria-hidden="true" />
                    <strong>Lý do hủy:</strong> {cancelHistoryNote}
                  </Alert>
                )}

                {/* VISUAL ORDER TRACKER */}
                {currentStepIdx >= 0 && (
                  <Row className="g-2 mt-4 pt-3 border-top">
                    {FLOW_STEPS.map((step, idx) => {
                      const done = idx <= currentStepIdx;
                      return (
                        <Col key={step.key} xs={6} sm>
                          <div
                            className="p-2 rounded-3 text-center small"
                            style={{
                              background: done ? "var(--acc-accent-soft)" : "var(--acc-elevated)",
                              color: done ? "var(--acc-accent)" : "var(--acc-muted)",
                              fontWeight: done ? 700 : 500,
                            }}
                          >
                            <i className={`bi ${step.icon} d-block fs-5 mb-1`} aria-hidden="true" />
                            <span>{step.label}</span>
                          </div>
                        </Col>
                      );
                    })}
                  </Row>
                )}
              </section>

              {/* RECIPIENT & SUMMARY */}
              <Row className="g-4">
                <Col xs={12} lg={5}>
                  <section className="account-card h-100">
                    <div className="account-card-header">
                      <h2 className="h6 fw-bold mb-0">Thông tin nhận hàng</h2>
                    </div>
                    <div className="p-4 d-grid gap-2 small">
                      <div className="fw-bold fs-6">{order.customer_name || "Khách hàng"}</div>
                      {order.customer_phone && (
                        <div className="text-secondary">
                          <i className="bi bi-telephone me-2" aria-hidden="true" />
                          {order.customer_phone}
                        </div>
                      )}
                      {order.customer_email && (
                        <div className="text-secondary">
                          <i className="bi bi-envelope me-2" aria-hidden="true" />
                          {order.customer_email}
                        </div>
                      )}
                      {shippingAddress && (
                        <div className="text-secondary mt-1">
                          <i className="bi bi-geo-alt me-2" aria-hidden="true" />
                          {shippingAddress}
                        </div>
                      )}
                      {order.customer_note && (
                        <div className="mt-2 pt-2 border-top">
                          <strong>Ghi chú:</strong> {order.customer_note}
                        </div>
                      )}
                    </div>
                  </section>
                </Col>

                <Col xs={12} lg={7}>
                  <section className="account-card h-100">
                    <div className="account-card-header d-flex justify-content-between align-items-center">
                      <h2 className="h6 fw-bold mb-0">Sản phẩm đã đặt ({order.items?.length ?? 0})</h2>
                    </div>

                    <div className="table-responsive">
                      <Table className="mb-0 align-middle">
                        <thead className="table-light">
                          <tr>
                            <th className="ps-4">Sản phẩm</th>
                            <th className="text-center">SL</th>
                            <th className="text-end">Đơn giá</th>
                            <th className="pe-4 text-end">Thành tiền</th>
                          </tr>
                        </thead>
                        <tbody>
                          {order.items?.map((item, idx) => (
                            <tr key={`${item.sku}-${idx}`}>
                              <td className="ps-4 py-3">
                                <div className="d-flex align-items-center gap-3">
                                  {item.image_url && (
                                    <img
                                      src={resolveImageUrl(item.image_url) ?? ""}
                                      alt={item.product_name}
                                      width={46}
                                      height={46}
                                      className="rounded-3 border bg-white p-1 flex-shrink-0"
                                      style={{ objectFit: "contain" }}
                                    />
                                  )}
                                  <div>
                                    <div className="fw-semibold small">{item.product_name}</div>
                                    <small className="text-secondary">
                                      {item.variant_description || item.sku || "Tiêu chuẩn"}
                                    </small>
                                  </div>
                                </div>
                              </td>
                              <td className="text-center account-money">{item.quantity}</td>
                              <td className="text-end small account-money">{formatPrice(item.unit_price)}</td>
                              <td className="pe-4 text-end small account-money">{formatPrice(item.line_total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>

                    <div className="p-4 border-top">
                      <div className="d-flex justify-content-between small mb-2">
                        <span className="text-secondary">Tạm tính</span>
                        <span className="account-money">{formatPrice(order.subtotal ?? order.total)}</span>
                      </div>
                      {Number(order.discount_amount ?? 0) > 0 && (
                        <div className="d-flex justify-content-between small text-success mb-2">
                          <span>Giảm giá</span>
                          <span className="account-money">-{formatPrice(order.discount_amount ?? 0)}</span>
                        </div>
                      )}
                      <div className="d-flex justify-content-between small mb-3">
                        <span className="text-secondary">Phí giao hàng</span>
                        <span className={`account-money ${Number(order.shipping_fee ?? 0) === 0 ? "text-success" : ""}`}>
                          {Number(order.shipping_fee ?? 0) === 0 ? "Miễn phí" : formatPrice(order.shipping_fee ?? 0)}
                        </span>
                      </div>
                      <div className="d-flex justify-content-between align-items-baseline pt-2 border-top">
                        <span className="fw-bold">Tổng thanh toán</span>
                        <strong className="fs-4 text-primary account-money">{formatPrice(order.total)}</strong>
                      </div>
                    </div>
                  </section>
                </Col>
              </Row>
            </div>
          ) : null}
        </Container>
      </main>

      {/* VIETQR MODAL */}
      <Modal show={qrModalOpen} onHide={() => setQrModalOpen(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h6 fw-bold">
            <i className="bi bi-qr-code-scan text-primary me-2" aria-hidden="true" />
            Quét mã VietQR — {order?.order_no}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="text-center p-4">
          {order && (
            <>
              <div className="p-3 rounded-4 border bg-white d-inline-block mb-3">
                <img
                  src={buildVietQrUrl({ amount: order.total, orderNo: order.order_no })}
                  alt={`Mã VietQR ${order.order_no}`}
                  className="img-fluid"
                  style={{ maxWidth: 240 }}
                />
              </div>
              <div className="small text-secondary">
                <div><strong>{VIETQR_CONFIG.bankName}</strong> · STK: <strong>{VIETQR_CONFIG.accountNo}</strong></div>
                <div>Chủ TK: <strong>{VIETQR_CONFIG.accountName}</strong></div>
                <div className="mt-1">
                  Số tiền: <strong className="text-primary">{formatPrice(order.total)}</strong> · Nội dung: <strong>{order.order_no}</strong>
                </div>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button type="button" variant="primary" className="apple-btn-pill px-4" onClick={() => setQrModalOpen(false)}>
            Đóng
          </Button>
        </Modal.Footer>
      </Modal>

      {/* CANCEL MODAL */}
      <Modal
        show={cancelOpen}
        onHide={() => {
          if (!submitting) setCancelOpen(false);
        }}
        centered
      >
        <Form onSubmit={confirmCancel}>
          <Modal.Header closeButton={!submitting}>
            <Modal.Title className="h6 fw-bold">
              <i className="bi bi-x-circle text-danger me-2" aria-hidden="true" />
              Hủy đơn hàng {order?.order_no}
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
                  id={`detail-cancel-${reason}`}
                  name="detailCancelReason"
                  label={<span className="small">{reason}</span>}
                  checked={cancelPreset === reason}
                  onChange={() => setCancelPreset(reason)}
                />
              ))}
            </div>
            <Form.Label htmlFor="detail-cancel-note" className="small fw-semibold">
              {cancelPreset === "Lý do khác" ? (
                <>
                  Nhập lý do hủy <span className="text-danger">*</span>
                </>
              ) : (
                "Ghi chú thêm (tùy chọn)"
              )}
            </Form.Label>
            <Form.Control
              id="detail-cancel-note"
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
              onClick={() => setCancelOpen(false)}
            >
              Giữ lại
            </Button>
            <Button type="submit" variant="danger" className="apple-btn-pill px-4" disabled={submitting}>
              {submitting ? <Spinner animation="border" size="sm" /> : "Xác nhận hủy"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* RETURN MODAL */}
      <Modal
        show={returnOpen}
        onHide={() => {
          if (!submitting) setReturnOpen(false);
        }}
        centered
      >
        <Form onSubmit={submitReturn}>
          <Modal.Header closeButton={!submitting}>
            <Modal.Title className="h6 fw-bold">Yêu cầu đổi trả đơn {order?.order_no}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form.Label htmlFor="detail-return-reason" className="small fw-semibold">
              Lý do đổi trả <span className="text-danger">*</span>
            </Form.Label>
            <Form.Control
              id="detail-return-reason"
              as="textarea"
              rows={3}
              required
              minLength={5}
              maxLength={500}
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" className="apple-btn-pill px-3" disabled={submitting} onClick={() => setReturnOpen(false)}>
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
