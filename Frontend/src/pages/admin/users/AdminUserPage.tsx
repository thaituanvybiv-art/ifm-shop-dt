import { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Col, Form, InputGroup, Modal, Placeholder, Row, Spinner, Table } from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { AdminEmptyState, AdminStat, StatusBadge } from "../../../components/admin/AdminUI";
import {
  getAdminUserOrders,
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
} from "../../../services/adminService";
import { resolveImageUrl } from "../../../utils/imageUrl";
import { useAuth } from "../../../hooks/useAuth";

interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  created_at: string;
  orders: number;
  total_spent: number;
  status: "active" | "inactive" | "locked";
  role: string;
  roleCode: string;
}

interface CustomerOrderItem {
  product_id: number;
  product_name: string;
  sku: string | null;
  variant_description: string | null;
  image_url: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

interface CustomerOrder {
  id: number;
  order_no: string;
  customer_name: string;
  customer_phone: string | null;
  address_line: string | null;
  ward: string | null;
  district: string | null;
  province: string | null;
  total: number;
  status: string;
  payment_status: string;
  customer_note: string | null;
  created_at: string;
  items: CustomerOrderItem[];
}

interface CustomerHistoryData {
  user: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    created_at: string;
  };
  summary: {
    total_orders: number;
    total_spent: number;
    delivered_orders: number;
    pending_orders: number;
    cancelled_orders: number;
  };
  orders: CustomerOrder[];
}

type UserQuickFilter = "all" | "customers" | "buyers" | "staff" | "locked";
type UserSort = "orders_desc" | "spent_desc" | "newest" | "name_asc";
type HistoryTab = "all" | "active" | "delivered" | "cancelled";

const ROLE_NAMES: Record<string, string> = {
  CUSTOMER: "Khách hàng",
  SALES: "Nhân viên bán hàng",
  WAREHOUSE: "Nhân viên kho",
  ADMIN: "Quản trị viên",
};

function formatVnd(value: number | string | undefined): string {
  const num = Number(value ?? 0);
  return `${(Number.isFinite(num) ? num : 0).toLocaleString("vi-VN")} ₫`;
}

function formatDateTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminUserPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.roles.includes("ADMIN") ?? false;

  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Filters
  const [quickFilter, setQuickFilter] = useState<UserQuickFilter>("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<UserSort>("orders_desc");

  // Action states
  const [savingRoleId, setSavingRoleId] = useState<number | null>(null);
  const [savingStatusId, setSavingStatusId] = useState<number | null>(null);

  // Customer Purchase & Order History Modal
  const [historyUser, setHistoryUser] = useState<UserRow | null>(null);
  const [historyData, setHistoryData] = useState<CustomerHistoryData | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyTab, setHistoryTab] = useState<HistoryTab>("all");

  useEffect(() => {
    let cancelled = false;
    getAdminUsers()
      .then((rows) => {
        if (cancelled) return;
        setUsers(
          rows.map((u: Record<string, unknown>) => {
            const roleCode = String(u.role_codes ?? "CUSTOMER").split(",")[0] || "CUSTOMER";
            return {
              id: Number(u.id),
              name: String(u.name ?? "Người dùng"),
              email: String(u.email ?? ""),
              phone: String(u.phone ?? "—"),
              created_at: String(u.created_at ?? ""),
              orders: Number(u.order_count ?? 0),
              total_spent: Number(u.total_spent ?? 0),
              status: (u.status as UserRow["status"]) ?? "active",
              role: String(u.roles ?? ROLE_NAMES[roleCode] ?? "Khách hàng"),
              roleCode,
            };
          }),
        );
        setError("");
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Không tải được danh sách người dùng.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  function refreshUsers() {
    setLoading(true);
    setError("");
    setReloadTick((t) => t + 1);
  }

  function resetFilters() {
    setQuickFilter("all");
    setStatusFilter("all");
    setQuery("");
    setSortBy("orders_desc");
  }

  async function openHistoryModal(target: UserRow) {
    setHistoryUser(target);
    setHistoryData(null);
    setHistoryError("");
    setHistoryTab("all");
    setHistoryLoading(true);
    try {
      const data = await getAdminUserOrders(target.id);
      setHistoryData(data as CustomerHistoryData);
    } catch (e: unknown) {
      setHistoryError(e instanceof Error ? e.message : "Không tải được lịch sử mua hàng.");
    } finally {
      setHistoryLoading(false);
    }
  }

  async function handleToggleStatus(target: UserRow) {
    const next = target.status === "active" ? "locked" : "active";
    setSavingStatusId(target.id);
    setError("");
    setNotice("");
    try {
      await updateAdminUserStatus(target.id, next);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, status: next } : u)));
      setNotice(
        next === "locked"
          ? `Đã khóa tài khoản “${target.name}”.`
          : `Đã mở khóa tài khoản “${target.name}”.`,
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không cập nhật được trạng thái tài khoản.");
    } finally {
      setSavingStatusId(null);
    }
  }

  async function handleChangeRole(target: UserRow, role: string) {
    setSavingRoleId(target.id);
    setError("");
    setNotice("");
    try {
      await updateAdminUserRole(target.id, role);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id ? { ...u, roleCode: role, role: ROLE_NAMES[role] ?? role } : u,
        ),
      );
      setNotice(`Đã chuyển vai trò của “${target.name}” sang ${ROLE_NAMES[role] ?? role}.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không đổi được vai trò tài khoản.");
    } finally {
      setSavingRoleId(null);
    }
  }

  const stats = useMemo(() => {
    const total = users.length;
    const customers = users.filter((u) => u.roleCode === "CUSTOMER").length;
    const buyers = users.filter((u) => u.orders > 0).length;
    const staff = users.filter((u) => ["SALES", "WAREHOUSE", "ADMIN"].includes(u.roleCode)).length;
    const locked = users.filter((u) => u.status === "locked").length;
    const totalOrders = users.reduce((sum, u) => sum + u.orders, 0);
    const totalSpent = users.reduce((sum, u) => sum + u.total_spent, 0);
    return { total, customers, buyers, staff, locked, totalOrders, totalSpent };
  }, [users]);

  const hasActiveFilter =
    quickFilter !== "all" || statusFilter !== "all" || query.trim() !== "" || sortBy !== "orders_desc";

  const visibleUsers = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("vi");
    const filtered = users.filter((u) => {
      if (quickFilter === "customers" && u.roleCode !== "CUSTOMER") return false;
      if (quickFilter === "buyers" && u.orders <= 0) return false;
      if (quickFilter === "staff" && !["SALES", "WAREHOUSE", "ADMIN"].includes(u.roleCode)) return false;
      if (quickFilter === "locked" && u.status !== "locked") return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (q) {
        const hay = `${u.name} ${u.email} ${u.phone} ${u.role}`.toLocaleLowerCase("vi");
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "spent_desc") return b.total_spent - a.total_spent;
      if (sortBy === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (sortBy === "name_asc") return a.name.localeCompare(b.name, "vi");
      const diff = b.orders - a.orders;
      return diff !== 0 ? diff : b.total_spent - a.total_spent;
    });
  }, [users, quickFilter, statusFilter, query, sortBy]);

  const filteredHistoryOrders = useMemo(() => {
    const list = historyData?.orders ?? [];
    if (historyTab === "active") {
      return list.filter((o) => ["pending", "confirmed", "preparing", "shipping"].includes(o.status));
    }
    if (historyTab === "delivered") {
      return list.filter((o) => o.status === "delivered");
    }
    if (historyTab === "cancelled") {
      return list.filter((o) => ["cancelled", "returned", "return_requested"].includes(o.status));
    }
    return list;
  }, [historyData, historyTab]);

  return (
    <AdminLayout title="Người dùng & Lịch sử mua hàng">
      {/* HERO BANNER */}
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Badge pill bg="primary" className="px-3 py-2">
                <i className="bi bi-people me-1" aria-hidden="true" />
                {stats.total} tài khoản
              </Badge>
              <button
                type="button"
                className="btn btn-sm p-0 border-0 bg-transparent"
                onClick={() => setQuickFilter("buyers")}
              >
                <Badge pill bg="success" className="px-3 py-2">
                  <i className="bi bi-bag-check me-1" aria-hidden="true" />
                  {stats.buyers} khách đã mua hàng
                </Badge>
              </button>
              {!isAdmin && (
                <Badge pill bg="info" text="dark" className="px-3 py-2">
                  <i className="bi bi-eye me-1" aria-hidden="true" />
                  Chế độ rà soát nhân viên
                </Badge>
              )}
            </div>
            <h2 className="admin-hero-title mb-1">Người dùng & Lịch sử mua hàng</h2>
            <p className="text-secondary mb-0">
              {isAdmin
                ? "Quản lý tài khoản, phân quyền nhân sự và rà soát chi tiết lịch sử đặt hàng, mua hàng của từng khách hàng."
                : "Tra cứu thông tin khách hàng và rà soát đầy đủ lịch sử đặt hàng, sản phẩm đã mua để hỗ trợ xử lý đơn."}
            </p>
          </Col>

          <Col xs={12} lg="auto">
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              disabled={loading}
              onClick={refreshUsers}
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
            label="Tổng tài khoản"
            value={loading ? "…" : stats.total}
            icon="bi-people"
            tone="primary"
            note={`${stats.customers} khách hàng • ${stats.staff} nhân sự`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Khách đã đặt hàng"
            value={loading ? "…" : stats.buyers}
            icon="bi-bag-check"
            tone="success"
            note={`${stats.totalOrders} tổng đơn hàng`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng chi tiêu khách"
            value={loading ? "…" : formatVnd(stats.totalSpent)}
            icon="bi-currency-exchange"
            tone="info"
            note="Không tính đơn đã hủy / hoàn"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tài khoản bị khóa"
            value={loading ? "…" : stats.locked}
            icon="bi-shield-lock"
            tone="warning"
            note={stats.locked === 0 ? "Tất cả tài khoản bình thường" : "Cần quản trị viên rà soát"}
          />
        </Col>
      </Row>

      {/* FILTER BAR */}
      <section className="admin-filter-bar mb-4" aria-label="Bộ lọc người dùng">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3 pb-3 border-bottom">
          <span className="small fw-semibold text-secondary me-1">
            <i className="bi bi-funnel me-1" aria-hidden="true" />
            Nhóm tài khoản:
          </span>
          {(
            [
              { id: "all", label: "Tất cả", count: stats.total },
              { id: "customers", label: "Khách hàng", count: stats.customers },
              { id: "buyers", label: "Đã mua hàng", count: stats.buyers },
              { id: "staff", label: "Nhân sự", count: stats.staff },
              { id: "locked", label: "Đã khóa", count: stats.locked },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`btn btn-sm apple-btn-pill px-3 ${quickFilter === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setQuickFilter(tab.id)}
            >
              {tab.label} <span className="ms-1 opacity-75">{tab.count}</span>
            </button>
          ))}
        </div>

        <Row className="g-3 align-items-end">
          <Col xs={12} lg={5}>
            <Form.Label htmlFor="user-search" className="small fw-semibold text-secondary mb-1">
              Tìm kiếm
            </Form.Label>
            <InputGroup size="sm">
              <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                <i className="bi bi-search" aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                id="user-search"
                type="search"
                placeholder="Tìm theo tên, email hoặc số điện thoại..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="border-start-0"
              />
            </InputGroup>
          </Col>

          <Col xs={6} md={4} lg={3}>
            <Form.Label htmlFor="user-status" className="small fw-semibold text-secondary mb-1">
              Trạng thái
            </Form.Label>
            <Form.Select
              id="user-status"
              size="sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hoạt động</option>
              <option value="inactive">Không hoạt động</option>
              <option value="locked">Đã khóa</option>
            </Form.Select>
          </Col>

          <Col xs={6} md={4} lg={2}>
            <Form.Label htmlFor="user-sort" className="small fw-semibold text-secondary mb-1">
              Sắp xếp
            </Form.Label>
            <Form.Select
              id="user-sort"
              size="sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as UserSort)}
            >
              <option value="orders_desc">Nhiều đơn nhất</option>
              <option value="spent_desc">Chi tiêu cao nhất</option>
              <option value="newest">Mới tham gia</option>
              <option value="name_asc">Tên A → Z</option>
            </Form.Select>
          </Col>

          {hasActiveFilter && (
            <Col xs={12} md={4} lg={2} className="text-lg-end">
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

      {/* USER TABLE */}
      <Card className="admin-panel">
        <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h3 className="h6 fw-bold mb-1">Danh sách tài khoản</h3>
            <small className="text-secondary">
              Bấm “Lịch sử mua” ở từng dòng để rà soát toàn bộ đơn đặt hàng và sản phẩm khách đã mua.
            </small>
          </div>
          <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
            {visibleUsers.length} tài khoản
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
        ) : visibleUsers.length === 0 ? (
          <AdminEmptyState
            icon="bi-people"
            title="Không tìm thấy người dùng phù hợp"
            description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc vai trò."
          />
        ) : (
          <div className="table-responsive">
            <Table hover className="admin-table mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Tài khoản</th>
                  <th>Liên hệ</th>
                  <th className="text-end">Đơn & Chi tiêu</th>
                  <th>Vai trò</th>
                  <th className="text-center">Trạng thái</th>
                  <th className="pe-4 text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleUsers.map((u) => {
                  const initial = (u.name.trim().split(" ").slice(-1)[0] || u.name || "U").charAt(0).toUpperCase();
                  return (
                    <tr key={u.id} className="admin-order-row">
                      <td className="ps-4">
                        <div className="d-flex align-items-center gap-3">
                          <span className="admin-avatar" aria-hidden="true">
                            {initial}
                          </span>
                          <div className="min-w-0">
                            <div className="fw-semibold text-truncate" style={{ maxWidth: 200 }}>
                              {u.name}
                            </div>
                            <small className="text-secondary d-block text-truncate" style={{ maxWidth: 220 }}>
                              {u.email}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td className="small">
                        <div>{u.phone}</div>
                        <small className="text-secondary">
                          Tham gia: {new Date(u.created_at).toLocaleDateString("vi-VN")}
                        </small>
                      </td>

                      <td className="text-end text-nowrap">
                        <div className="fw-semibold admin-money">{u.orders} đơn</div>
                        <small className="text-secondary admin-money">{formatVnd(u.total_spent)}</small>
                      </td>

                      <td>
                        {isAdmin && u.roleCode !== "ADMIN" ? (
                          <Form.Select
                            size="sm"
                            style={{ minWidth: 165 }}
                            value={u.roleCode}
                            disabled={savingRoleId === u.id}
                            aria-label={`Vai trò ${u.name}`}
                            onChange={(e) => void handleChangeRole(u, e.target.value)}
                          >
                            <option value="CUSTOMER">Khách hàng</option>
                            <option value="SALES">Nhân viên bán hàng</option>
                            <option value="WAREHOUSE">Nhân viên kho</option>
                          </Form.Select>
                        ) : (
                          <Badge
                            bg={u.roleCode === "ADMIN" ? "dark" : u.roleCode === "CUSTOMER" ? "secondary-subtle" : "info-subtle"}
                            text={u.roleCode === "ADMIN" ? "light" : u.roleCode === "CUSTOMER" ? "secondary" : "info"}
                            pill
                            className="px-3 py-2"
                          >
                            {ROLE_NAMES[u.roleCode] ?? u.role}
                          </Badge>
                        )}
                      </td>

                      <td className="text-center">
                        <StatusBadge status={u.status} />
                      </td>

                      <td className="pe-4 text-end text-nowrap">
                        <div className="d-inline-flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline-primary"
                            className="apple-btn-pill px-3"
                            onClick={() => void openHistoryModal(u)}
                          >
                            <i className="bi bi-clock-history me-1" aria-hidden="true" />
                            Lịch sử mua
                          </Button>
                          {isAdmin && u.roleCode !== "ADMIN" && (
                            <Button
                              type="button"
                              size="sm"
                              variant={u.status === "active" ? "outline-warning" : "outline-success"}
                              className="apple-btn-pill px-3"
                              disabled={savingStatusId === u.id}
                              onClick={() => void handleToggleStatus(u)}
                            >
                              {savingStatusId === u.id ? (
                                <Spinner animation="border" size="sm" />
                              ) : u.status === "active" ? (
                                "Khóa"
                              ) : (
                                "Mở khóa"
                              )}
                            </Button>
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

      {/* CUSTOMER PURCHASE & ORDER HISTORY MODAL */}
      <Modal
        show={Boolean(historyUser)}
        onHide={() => setHistoryUser(null)}
        size="lg"
        centered
        scrollable
      >
        <Modal.Header closeButton>
          <div>
            <small className="text-secondary d-block">Lịch sử mua hàng & đặt hàng của khách hàng</small>
            <Modal.Title className="h5 fw-bold mb-0">
              {historyUser?.name} <span className="text-secondary fw-normal small">({historyUser?.email})</span>
            </Modal.Title>
          </div>
        </Modal.Header>

        <Modal.Body className="p-4">
          {historyLoading ? (
            <div className="text-center py-5">
              <Spinner animation="border" variant="primary" />
              <div className="text-secondary small mt-2">Đang tải lịch sử đặt hàng...</div>
            </div>
          ) : historyError ? (
            <Alert variant="danger" className="rounded-4 mb-0">{historyError}</Alert>
          ) : historyData ? (
            <div className="d-grid gap-4">
              {/* CUSTOMER SUMMARY STATS */}
              <Row className="g-3">
                <Col xs={6} md={3}>
                  <div className="p-3 rounded-4 border text-center" style={{ background: "var(--admin-elevated)" }}>
                    <small className="text-secondary d-block">Tổng đơn đặt</small>
                    <strong className="fs-4 admin-money">{historyData.summary.total_orders}</strong>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="p-3 rounded-4 border text-center" style={{ background: "var(--admin-elevated)" }}>
                    <small className="text-secondary d-block">Tổng chi tiêu</small>
                    <strong className="fs-6 text-primary admin-money">{formatVnd(historyData.summary.total_spent)}</strong>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="p-3 rounded-4 border text-center" style={{ background: "var(--admin-elevated)" }}>
                    <small className="text-secondary d-block">Đã giao</small>
                    <strong className="fs-4 text-success admin-money">{historyData.summary.delivered_orders}</strong>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="p-3 rounded-4 border text-center" style={{ background: "var(--admin-elevated)" }}>
                    <small className="text-secondary d-block">Hủy / Đổi trả</small>
                    <strong className="fs-4 text-danger admin-money">{historyData.summary.cancelled_orders}</strong>
                  </div>
                </Col>
              </Row>

              {/* MODAL FILTER TABS */}
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div className="admin-segmented" role="tablist" aria-label="Lọc lịch sử đơn hàng">
                  {(
                    [
                      { id: "all", label: `Tất cả (${historyData.summary.total_orders})` },
                      { id: "active", label: `Đang xử lý (${historyData.summary.pending_orders})` },
                      { id: "delivered", label: `Đã giao (${historyData.summary.delivered_orders})` },
                      { id: "cancelled", label: `Hủy / Trả (${historyData.summary.cancelled_orders})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={historyTab === tab.id}
                      className={`admin-segmented-btn ${historyTab === tab.id ? "is-active" : ""}`}
                      onClick={() => setHistoryTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                {historyData.user.phone && (
                  <small className="text-secondary">
                    <i className="bi bi-telephone me-1" aria-hidden="true" />
                    {historyData.user.phone}
                  </small>
                )}
              </div>

              {/* ORDER CARDS WITH PURCHASED ITEMS */}
              {filteredHistoryOrders.length === 0 ? (
                <AdminEmptyState
                  icon="bi-bag"
                  title="Chưa có đơn hàng nào trong mục này"
                  description="Khách hàng chưa phát sinh đơn hàng phù hợp với bộ lọc đang chọn."
                />
              ) : (
                <div className="d-grid gap-3">
                  {filteredHistoryOrders.map((order) => {
                    const addr = [order.address_line, order.ward, order.district, order.province]
                      .filter(Boolean)
                      .join(", ");
                    return (
                      <Card key={order.id} className="border rounded-4 overflow-hidden">
                        <Card.Header
                          className="p-3 d-flex flex-wrap align-items-center justify-content-between gap-2"
                          style={{ background: "var(--admin-elevated)" }}
                        >
                          <div>
                            <strong className="me-2">{order.order_no}</strong>
                            <small className="text-secondary">{formatDateTime(order.created_at)}</small>
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            <StatusBadge status={order.status} />
                            <strong className="text-primary admin-money">{formatVnd(order.total)}</strong>
                          </div>
                        </Card.Header>
                        <Card.Body className="p-3">
                          {order.items.length > 0 && (
                            <div className="d-grid gap-2">
                              {order.items.map((item, idx) => (
                                <div
                                  key={`${order.id}-${item.product_id}-${idx}`}
                                  className="d-flex align-items-center justify-content-between gap-3 py-1"
                                >
                                  <div className="d-flex align-items-center gap-2 min-w-0">
                                    {item.image_url && (
                                      <img
                                        src={resolveImageUrl(item.image_url) ?? ""}
                                        alt={item.product_name}
                                        width={40}
                                        height={40}
                                        className="rounded border bg-white p-1 flex-shrink-0"
                                        style={{ objectFit: "contain" }}
                                      />
                                    )}
                                    <div className="min-w-0">
                                      <div className="small fw-semibold text-truncate">{item.product_name}</div>
                                      <small className="text-secondary">
                                        {item.variant_description || item.sku || "Tiêu chuẩn"} × {item.quantity}
                                      </small>
                                    </div>
                                  </div>
                                  <span className="small admin-money flex-shrink-0">{formatVnd(item.line_total)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          {addr && (
                            <div className="small text-secondary mt-2 pt-2 border-top">
                              <i className="bi bi-geo-alt me-1" aria-hidden="true" />
                              {addr}
                            </div>
                          )}
                        </Card.Body>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </Modal.Body>

        <Modal.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            className="apple-btn-pill px-4"
            onClick={() => setHistoryUser(null)}
          >
            Đóng
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
}
