import { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Col, Form, InputGroup, Modal, Placeholder, Row, Spinner, Table } from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { AdminEmptyState, AdminStat, StatusBadge } from "../../../components/admin/AdminUI";
import { getAdminOrderDetail, getAdminOrders, updateAdminOrderPaymentStatus, updateAdminOrderStatus } from "../../../services/adminService";
import { resolveImageUrl } from "../../../utils/imageUrl";
import { useAuth } from "../../../hooks/useAuth";

interface OrderRow {
  id: number;
  order_no: string;
  user_id?: number | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  created_at: string;
  total: number;
  payment_status: string;
  payment_method: string;
  status: string;
  item_count: number;
}

interface OrderDetailItem {
  id: number;
  product_id: number;
  product_name: string;
  sku: string | null;
  variant_description: string | null;
  image_url: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

interface OrderHistoryEntry {
  id: number;
  previous_status: string | null;
  new_status: string;
  note: string | null;
  created_at: string;
}

interface OrderDetailData extends OrderRow {
  address_line?: string | null;
  ward?: string | null;
  district?: string | null;
  province?: string | null;
  subtotal?: number;
  discount_amount?: number;
  shipping_fee?: number;
  customer_note?: string | null;
  items: OrderDetailItem[];
  history: OrderHistoryEntry[];
}

type OrderSort = "newest" | "total_desc" | "total_asc";

const TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["shipping", "cancelled"],
  shipping: ["delivered", "return_requested"],
  delivered: ["return_requested"],
  return_requested: ["returned"],
  cancelled: [],
  returned: [],
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  preparing: "Đang chuẩn bị",
  shipping: "Đang giao",
  delivered: "Đã giao",
  cancelled: "Đã hủy",
  return_requested: "Yêu cầu đổi trả",
  returned: "Đã trả hàng",
};

const PAYMENT_METHOD_META: Record<string, { label: string; icon: string; tone: string }> = {
  vietqr: { label: "Chuyển khoản QR", icon: "bi-qr-code-scan", tone: "primary" },
  bank_transfer: { label: "Chuyển khoản", icon: "bi-bank", tone: "info" },
  cod: { label: "Tiền mặt (COD)", icon: "bi-cash-coin", tone: "secondary" },
};

const PAYMENT_LABELS: Record<string, { label: string; tone: string }> = {
  paid: { label: "Đã thanh toán", tone: "success" },
  unpaid: { label: "Chưa thanh toán", tone: "warning" },
  pending: { label: "Chờ thanh toán", tone: "warning" },
  refunded: { label: "Đã hoàn tiền", tone: "secondary" },
  failed: { label: "Thất bại", tone: "danger" },
};

function formatVnd(value: number | string | undefined): string {
  const num = Number(value ?? 0);
  return `${(Number.isFinite(num) ? num : 0).toLocaleString("vi-VN")} ₫`;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminOrderPage() {
  const { user } = useAuth();
  const isWarehouse = Boolean(user?.roles.includes("WAREHOUSE") && !user.roles.includes("ADMIN"));
  const canConfirmPayment = Boolean(user?.roles.includes("ADMIN") || user?.roles.includes("SALES"));

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Filters
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [sortBy, setSortBy] = useState<OrderSort>("newest");

  // Detail modal
  const [detailOrderId, setDetailOrderId] = useState<number | null>(null);
  const [detail, setDetail] = useState<OrderDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getAdminOrders()
      .then((rows) => {
        if (cancelled) return;
        setOrders(
          rows.map((r: Record<string, unknown>) => ({
            id: Number(r.id),
            order_no: String(r.order_no ?? ""),
            user_id: r.user_id ? Number(r.user_id) : null,
            customer_name: String(r.customer_name ?? "Khách lẻ"),
            customer_email: String(r.customer_email ?? "—"),
            customer_phone: String(r.customer_phone ?? "—"),
            created_at: String(r.created_at ?? ""),
            total: Number(r.total ?? 0),
            payment_status: String(r.payment_status ?? "unpaid"),
            payment_method: String(r.payment_method ?? "cod"),
            status: String(r.status ?? "pending"),
            item_count: Number(r.item_count ?? 0),
          })),
        );
        setError("");
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Không tải được danh sách đơn hàng.");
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

  function resetFilters() {
    setQuery("");
    setStatusFilter("all");
    setPaymentFilter("all");
    setMethodFilter("all");
    setSortBy("newest");
  }

  async function openDetail(orderId: number) {
    setDetailOrderId(orderId);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      const data = await getAdminOrderDetail(orderId);
      setDetail(data as OrderDetailData);
    } catch (e: unknown) {
      setDetailError(e instanceof Error ? e.message : "Không tải được chi tiết đơn hàng.");
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleUpdateStatus(orderId: number, orderNo: string, nextStatus: string) {
    setUpdatingId(orderId);
    setError("");
    setNotice("");
    try {
      await updateAdminOrderStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
      setNotice(`Đã cập nhật đơn ${orderNo} sang trạng thái “${STATUS_LABELS[nextStatus] ?? nextStatus}”.`);
      if (detailOrderId === orderId) {
        const refreshed = await getAdminOrderDetail(orderId);
        setDetail(refreshed as OrderDetailData);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không cập nhật được trạng thái đơn hàng.");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleConfirmPayment(orderId: number, orderNo: string) {
    setUpdatingId(orderId);
    setError("");
    setNotice("");
    try {
      await updateAdminOrderPaymentStatus(orderId, "paid");
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, payment_status: "paid" } : o)));
      setNotice(`Đã xác nhận thanh toán cho đơn ${orderNo}.`);
      if (detailOrderId === orderId) {
        const refreshed = await getAdminOrderDetail(orderId);
        setDetail(refreshed as OrderDetailData);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không thể xác nhận thanh toán.");
    } finally {
      setUpdatingId(null);
    }
  }

  function getAvailableTransitions(currentStatus: string): string[] {
    return (TRANSITIONS[currentStatus] ?? []).filter(
      (next) => !isWarehouse || ["preparing", "shipping"].includes(next),
    );
  }

  const stats = useMemo(() => {
    const total = orders.length;
    const pending = orders.filter((o) => o.status === "pending").length;
    const shipping = orders.filter((o) => o.status === "shipping").length;
    const delivered = orders.filter((o) => o.status === "delivered").length;
    const issues = orders.filter((o) => ["cancelled", "returned", "return_requested"].includes(o.status)).length;
    const validRevenue = orders
      .filter((o) => !["cancelled", "returned"].includes(o.status))
      .reduce((sum, o) => sum + o.total, 0);
    return { total, pending, shipping, delivered, issues, validRevenue };
  }, [orders]);

  const hasActiveFilter =
    query.trim() !== "" ||
    statusFilter !== "all" ||
    paymentFilter !== "all" ||
    methodFilter !== "all" ||
    sortBy !== "newest";

  const visibleOrders = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("vi");
    const filtered = orders.filter((order) => {
      if (statusFilter === "issues") {
        if (!["cancelled", "returned", "return_requested"].includes(order.status)) return false;
      } else if (statusFilter !== "all" && order.status !== statusFilter) {
        return false;
      }
      if (paymentFilter !== "all" && order.payment_status !== paymentFilter) return false;
      if (methodFilter !== "all" && order.payment_method !== methodFilter) return false;
      if (q) {
        const hay = `${order.order_no} ${order.customer_name} ${order.customer_phone} ${order.customer_email}`.toLocaleLowerCase("vi");
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "total_desc") return b.total - a.total;
      if (sortBy === "total_asc") return a.total - b.total;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [orders, query, statusFilter, paymentFilter, methodFilter, sortBy]);

  const detailAddress = detail
    ? [detail.address_line, detail.ward, detail.district, detail.province].filter(Boolean).join(", ")
    : "";

  return (
    <AdminLayout title="Quản lý đơn hàng">
      {/* HERO BANNER */}
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Badge pill bg="primary" className="px-3 py-2">
                <i className="bi bi-receipt me-1" aria-hidden="true" />
                {stats.total} đơn hàng
              </Badge>
              {stats.pending > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 bg-transparent"
                  onClick={() => setStatusFilter("pending")}
                >
                  <Badge pill bg="warning" text="dark" className="px-3 py-2">
                    <i className="bi bi-clock-history me-1" aria-hidden="true" />
                    {stats.pending} chờ xác nhận
                  </Badge>
                </button>
              )}
              {stats.shipping > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 bg-transparent"
                  onClick={() => setStatusFilter("shipping")}
                >
                  <Badge pill bg="info" text="dark" className="px-3 py-2">
                    <i className="bi bi-truck me-1" aria-hidden="true" />
                    {stats.shipping} đang giao
                  </Badge>
                </button>
              )}
            </div>
            <h2 className="admin-hero-title mb-1">Quản lý đơn hàng</h2>
            <p className="text-secondary mb-0">
              {isWarehouse
                ? "Rà soát chi tiết đơn hàng, lịch sử xử lý và cập nhật trạng thái đóng gói, bàn giao vận chuyển."
                : "Xác nhận đơn, kiểm tra chi tiết sản phẩm đặt mua, lịch sử trạng thái và xử lý đổi trả."}
            </p>
          </Col>

          <Col xs={12} lg="auto">
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              disabled={loading}
              onClick={refreshOrders}
            >
              <i className={`bi ${loading ? "bi-hourglass-split" : "bi-arrow-clockwise"} me-2`} aria-hidden="true" />
              Làm mới
            </Button>
          </Col>
        </Row>
      </section>

      {/* KPI STRIP */}
      <Row className="g-3 mb-4">
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng đơn hàng"
            value={loading ? "…" : stats.total}
            icon="bi-receipt"
            tone="primary"
            note={`${stats.delivered} đơn đã giao thành công`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Chờ xác nhận"
            value={loading ? "…" : stats.pending}
            icon="bi-hourglass-split"
            tone="warning"
            note="Cần nhân viên kiểm tra sớm"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Đang giao hàng"
            value={loading ? "…" : stats.shipping}
            icon="bi-truck"
            tone="info"
            note={`${stats.issues} đơn hủy / đổi trả`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Doanh số hợp lệ"
            value={loading ? "…" : formatVnd(stats.validRevenue)}
            icon="bi-currency-exchange"
            tone="success"
            note="Không tính đơn đã hủy / hoàn"
          />
        </Col>
      </Row>

      {/* FILTER BAR */}
      <section className="admin-filter-bar mb-4" aria-label="Bộ lọc đơn hàng">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3 pb-3 border-bottom">
          <span className="small fw-semibold text-secondary me-1">
            <i className="bi bi-funnel me-1" aria-hidden="true" />
            Trạng thái:
          </span>
          {[
            { id: "all", label: "Tất cả", count: stats.total },
            { id: "pending", label: "Chờ xác nhận", count: stats.pending },
            { id: "confirmed", label: "Đã xác nhận", count: orders.filter((o) => o.status === "confirmed").length },
            { id: "preparing", label: "Đang chuẩn bị", count: orders.filter((o) => o.status === "preparing").length },
            { id: "shipping", label: "Đang giao", count: stats.shipping },
            { id: "delivered", label: "Đã giao", count: stats.delivered },
            { id: "issues", label: "Hủy / Đổi trả", count: stats.issues },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`btn btn-sm apple-btn-pill px-3 ${statusFilter === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label} <span className="ms-1 opacity-75">{tab.count}</span>
            </button>
          ))}
        </div>

        <Row className="g-3 align-items-end">
          <Col xs={12} lg={4}>
            <Form.Label htmlFor="order-search" className="small fw-semibold text-secondary mb-1">
              Tìm kiếm đơn hàng
            </Form.Label>
            <InputGroup size="sm">
              <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                <i className="bi bi-search" aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                id="order-search"
                type="search"
                placeholder="Tìm mã đơn, tên khách hàng, SĐT hoặc email..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="border-start-0"
              />
            </InputGroup>
          </Col>

          <Col xs={6} md={4} lg={2}>
            <Form.Label htmlFor="order-method" className="small fw-semibold text-secondary mb-1">
              Hình thức
            </Form.Label>
            <Form.Select
              id="order-method"
              size="sm"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
            >
              <option value="all">Tất cả hình thức</option>
              <option value="vietqr">Chuyển khoản QR</option>
              <option value="bank_transfer">Chuyển khoản NH</option>
              <option value="cod">Tiền mặt (COD)</option>
            </Form.Select>
          </Col>

          <Col xs={6} md={4} lg={2}>
            <Form.Label htmlFor="order-payment" className="small fw-semibold text-secondary mb-1">
              Thanh toán
            </Form.Label>
            <Form.Select
              id="order-payment"
              size="sm"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="paid">Đã thanh toán</option>
              <option value="unpaid">Chưa thanh toán</option>
              <option value="pending">Chờ thanh toán</option>
              <option value="refunded">Đã hoàn tiền</option>
            </Form.Select>
          </Col>

          <Col xs={6} md={4} lg={2}>
            <Form.Label htmlFor="order-sort" className="small fw-semibold text-secondary mb-1">
              Sắp xếp
            </Form.Label>
            <Form.Select
              id="order-sort"
              size="sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as OrderSort)}
            >
              <option value="newest">Mới nhất</option>
              <option value="total_desc">Giá trị cao → thấp</option>
              <option value="total_asc">Giá trị thấp → cao</option>
            </Form.Select>
          </Col>

          {hasActiveFilter && (
            <Col xs={6} md={12} lg={2} className="text-lg-end">
              <Button
                type="button"
                size="sm"
                variant="outline-secondary"
                className="apple-btn-pill px-3"
                onClick={resetFilters}
              >
                <i className="bi bi-x-lg me-1" aria-hidden="true" />
                Đặt lại
              </Button>
            </Col>
          )}
        </Row>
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

      {/* ORDERS TABLE */}
      <Card className="admin-panel">
        <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h3 className="h6 fw-bold mb-1">Danh sách đơn đặt hàng</h3>
            <small className="text-secondary">
              Bấm vào mã đơn hoặc nút “Chi tiết” để xem đầy đủ sản phẩm đã đặt và lịch sử xử lý.
            </small>
          </div>
          <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
            {visibleOrders.length} đơn hàng
          </Badge>
        </Card.Header>

        {loading ? (
          <Card.Body className="p-4">
            <Placeholder animation="glow">
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 48 }} />
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 48 }} />
              <Placeholder xs={10} className="rounded" style={{ height: 48 }} />
            </Placeholder>
          </Card.Body>
        ) : visibleOrders.length === 0 ? (
          <AdminEmptyState
            icon="bi-receipt"
            title="Không tìm thấy đơn hàng phù hợp"
            description="Thử thay đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm."
          />
        ) : (
          <div className="table-responsive">
            <Table hover className="admin-table mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Mã đơn</th>
                  <th>Khách hàng</th>
                  <th>Ngày đặt</th>
                  <th>Thanh toán</th>
                  <th className="text-end">Tổng tiền</th>
                  <th className="text-center">Trạng thái</th>
                  <th className="pe-4 text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map((order) => {
                  const available = getAvailableTransitions(order.status);
                  const payMeta = PAYMENT_LABELS[order.payment_status] ?? { label: order.payment_status, tone: "secondary" };
                  const methodMeta = PAYMENT_METHOD_META[order.payment_method] ?? PAYMENT_METHOD_META.cod;
                  return (
                    <tr key={order.id} className="admin-order-row">
                      <td className="ps-4">
                        <button
                          type="button"
                          className="btn btn-link p-0 fw-semibold text-decoration-none text-start"
                          onClick={() => void openDetail(order.id)}
                        >
                          {order.order_no}
                        </button>
                        <small className="d-block text-secondary">{order.item_count} sản phẩm</small>
                      </td>

                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <span className="admin-avatar" style={{ width: 34, height: 34, fontSize: "0.82rem" }} aria-hidden="true">
                            {(order.customer_name || "K").trim().charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="fw-medium text-truncate" style={{ maxWidth: 180 }}>
                              {order.customer_name}
                            </div>
                            <small className="text-secondary">{order.customer_phone}</small>
                          </div>
                        </div>
                      </td>

                      <td className="small text-secondary text-nowrap">
                        {formatDateTime(order.created_at)}
                      </td>

                      <td>
                        <div className="d-flex flex-column align-items-start gap-1">
                          <Badge bg={`${methodMeta.tone}-subtle`} text={methodMeta.tone} pill className="px-2 py-1">
                            <i className={`bi ${methodMeta.icon} me-1`} aria-hidden="true" />
                            {methodMeta.label}
                          </Badge>
                          <Badge bg={`${payMeta.tone}-subtle`} text={payMeta.tone} pill className="px-2 py-1">
                            {payMeta.label}
                          </Badge>
                        </div>
                      </td>

                      <td className="text-end admin-money text-nowrap">
                        {formatVnd(order.total)}
                      </td>

                      <td className="text-center">
                        <StatusBadge status={order.status} />
                      </td>

                      <td className="pe-4 text-end text-nowrap">
                        <div className="d-inline-flex align-items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline-primary"
                            className="apple-btn-pill px-3"
                            onClick={() => void openDetail(order.id)}
                          >
                            <i className="bi bi-eye me-1" aria-hidden="true" />
                            Chi tiết
                          </Button>
                          {available.length > 0 && (
                            <Form.Select
                              size="sm"
                              aria-label={`Cập nhật trạng thái ${order.order_no}`}
                              style={{ width: 155 }}
                              value=""
                              disabled={updatingId === order.id}
                              onChange={(e) => {
                                if (e.target.value) {
                                  void handleUpdateStatus(order.id, order.order_no, e.target.value);
                                }
                              }}
                            >
                              <option value="">Chuyển trạng thái</option>
                              {available.map((next) => (
                                <option key={next} value={next}>
                                  {STATUS_LABELS[next] ?? next}
                                </option>
                              ))}
                            </Form.Select>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {/* ORDER DETAIL & HISTORY MODAL */}
      <Modal
        show={detailOrderId !== null}
        onHide={() => setDetailOrderId(null)}
        size="lg"
        centered
        scrollable
      >
        <Modal.Header closeButton>
          <div>
            <small className="text-secondary d-block">Chi tiết đơn hàng & Lịch sử xử lý</small>
            <Modal.Title className="h5 fw-bold mb-0">
              {detail?.order_no ?? `Đơn #${detailOrderId ?? ""}`}
            </Modal.Title>
          </div>
        </Modal.Header>

        <Modal.Body className="p-4">
          {detailLoading ? (
            <div className="text-center py-5">
              <Spinner animation="border" variant="primary" />
              <div className="text-secondary small mt-2">Đang tải chi tiết đơn hàng...</div>
            </div>
          ) : detailError ? (
            <Alert variant="danger" className="rounded-4 mb-0">{detailError}</Alert>
          ) : detail ? (
            <div className="d-grid gap-4">
              {/* CUSTOMER & DELIVERY INFO */}
              <Row className="g-3">
                <Col xs={12} md={6}>
                  <div className="p-3 rounded-4 border h-100" style={{ background: "var(--admin-elevated)" }}>
                    <div className="small fw-bold text-uppercase text-secondary mb-2">Thông tin khách hàng</div>
                    <div className="fw-semibold">{detail.customer_name}</div>
                    <div className="small text-secondary mt-1">
                      <i className="bi bi-telephone me-2" aria-hidden="true" />
                      {detail.customer_phone || "—"}
                    </div>
                    <div className="small text-secondary mt-1">
                      <i className="bi bi-envelope me-2" aria-hidden="true" />
                      {detail.customer_email || "—"}
                    </div>
                    {detailAddress && (
                      <div className="small text-secondary mt-2">
                        <i className="bi bi-geo-alt me-2" aria-hidden="true" />
                        {detailAddress}
                      </div>
                    )}
                    {detail.customer_note && (
                      <div className="small mt-2 pt-2 border-top">
                        <strong>Ghi chú:</strong> {detail.customer_note}
                      </div>
                    )}
                  </div>
                </Col>

                <Col xs={12} md={6}>
                  <div className="p-3 rounded-4 border h-100" style={{ background: "var(--admin-elevated)" }}>
                    <div className="small fw-bold text-uppercase text-secondary mb-2">Tóm tắt đơn hàng</div>
                    <div className="d-flex justify-content-between small mb-2">
                      <span className="text-secondary">Ngày đặt</span>
                      <span className="fw-medium">{formatDateTime(detail.created_at)}</span>
                    </div>
                    <div className="d-flex justify-content-between small mb-2">
                      <span className="text-secondary">Trạng thái</span>
                      <StatusBadge status={detail.status} />
                    </div>
                    <div className="d-flex justify-content-between small mb-2">
                      <span className="text-secondary">Hình thức</span>
                      <span className="fw-medium">
                        <i
                          className={`bi ${(PAYMENT_METHOD_META[detail.payment_method] ?? PAYMENT_METHOD_META.cod).icon} me-1 text-primary`}
                          aria-hidden="true"
                        />
                        {(PAYMENT_METHOD_META[detail.payment_method] ?? PAYMENT_METHOD_META.cod).label}
                      </span>
                    </div>
                    <div className="d-flex justify-content-between small mb-2">
                      <span className="text-secondary">Thanh toán</span>
                      <span className="fw-medium">
                        {(PAYMENT_LABELS[detail.payment_status] ?? { label: detail.payment_status }).label}
                      </span>
                    </div>
                    <div className="d-flex justify-content-between small mb-1 pt-2 border-top">
                      <span className="text-secondary">Tạm tính</span>
                      <span className="admin-money">{formatVnd(detail.subtotal ?? detail.total)}</span>
                    </div>
                    {Number(detail.discount_amount ?? 0) > 0 && (
                      <div className="d-flex justify-content-between small text-success mb-1">
                        <span>Giảm giá</span>
                        <span className="admin-money">-{formatVnd(detail.discount_amount)}</span>
                      </div>
                    )}
                    {Number(detail.shipping_fee ?? 0) > 0 && (
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="text-secondary">Phí giao hàng</span>
                        <span className="admin-money">{formatVnd(detail.shipping_fee)}</span>
                      </div>
                    )}
                    <div className="d-flex justify-content-between align-items-baseline pt-2 mt-2 border-top">
                      <span className="fw-semibold">Tổng cộng</span>
                      <strong className="fs-5 text-primary admin-money">{formatVnd(detail.total)}</strong>
                    </div>
                  </div>
                </Col>
              </Row>

              {/* ORDER ITEMS */}
              <div>
                <h4 className="h6 fw-bold mb-2">
                  Sản phẩm đã đặt ({detail.items.length})
                </h4>
                <div className="table-responsive rounded-4 border">
                  <Table className="admin-table mb-0">
                    <thead className="table-light">
                      <tr>
                        <th className="ps-3">Sản phẩm</th>
                        <th className="text-center">SL</th>
                        <th className="text-end">Đơn giá</th>
                        <th className="pe-3 text-end">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items.map((item) => (
                        <tr key={item.id}>
                          <td className="ps-3">
                            <div className="d-flex align-items-center gap-2">
                              {item.image_url && (
                                <img
                                  src={resolveImageUrl(item.image_url) ?? ""}
                                  alt={item.product_name}
                                  width={42}
                                  height={42}
                                  className="rounded border bg-white p-1 flex-shrink-0"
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
                          <td className="text-center admin-money">{item.quantity}</td>
                          <td className="text-end small admin-money">{formatVnd(item.unit_price)}</td>
                          <td className="pe-3 text-end small admin-money">{formatVnd(item.line_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </div>

              {/* STATUS HISTORY TIMELINE */}
              <div>
                <h4 className="h6 fw-bold mb-2">
                  <i className="bi bi-clock-history me-2 text-primary" aria-hidden="true" />
                  Lịch sử trạng thái đơn hàng
                </h4>
                {detail.history.length === 0 ? (
                  <div className="small text-secondary">Chưa có ghi nhận lịch sử thay đổi trạng thái.</div>
                ) : (
                  <div className="d-grid gap-2">
                    {detail.history.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3 rounded-3 border d-flex flex-wrap justify-content-between align-items-start gap-2"
                        style={{ background: "var(--admin-elevated)" }}
                      >
                        <div>
                          <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                            {entry.previous_status && (
                              <>
                                <StatusBadge status={entry.previous_status} />
                                <i className="bi bi-arrow-right small text-secondary" aria-hidden="true" />
                              </>
                            )}
                            <StatusBadge status={entry.new_status} />
                          </div>
                          {entry.note && <div className="small text-secondary">{entry.note}</div>}
                        </div>
                        <small className="text-secondary text-nowrap">{formatDateTime(entry.created_at)}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </Modal.Body>

        <Modal.Footer className="d-flex flex-wrap justify-content-between gap-2">
          <div className="d-flex flex-wrap gap-2">
            {detail && canConfirmPayment && detail.payment_status !== "paid" && detail.status !== "cancelled" && (
              <Button
                type="button"
                size="sm"
                variant="success"
                className="apple-btn-pill px-3"
                disabled={updatingId === detail.id}
                onClick={() => void handleConfirmPayment(detail.id, detail.order_no)}
              >
                <i className="bi bi-check2-circle me-1" aria-hidden="true" />
                Xác nhận đã thanh toán
              </Button>
            )}
            {detail &&
              getAvailableTransitions(detail.status).map((next) => (
                <Button
                  key={next}
                  type="button"
                  size="sm"
                  variant={next === "cancelled" ? "outline-danger" : "primary"}
                  className="apple-btn-pill px-3"
                  disabled={updatingId === detail.id}
                  onClick={() => void handleUpdateStatus(detail.id, detail.order_no, next)}
                >
                  {STATUS_LABELS[next] ?? next}
                </Button>
              ))}
          </div>
          <Button
            type="button"
            variant="outline-secondary"
            className="apple-btn-pill px-4"
            onClick={() => setDetailOrderId(null)}
          >
            Đóng
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
}
