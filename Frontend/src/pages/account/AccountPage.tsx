import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, Badge, Button, Col, Container, Form, Modal, Placeholder, Row, Spinner } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { useAuth } from "../../hooks/useAuth";
import { getMyOrders } from "../../services/orderService";
import type { OrderSummary } from "../../services/orderService";
import { updateMe } from "../../services/authService";
import {
  createCustomerAddress,
  deleteCustomerAddress,
  getCustomerAddresses,
  setDefaultCustomerAddress,
  updateCustomerAddress,
} from "../../services/accountService";
import type { CustomerAddress, CustomerAddressInput } from "../../services/accountService";
import { formatPrice } from "../../utils/formatPrice";
import VietnamAddressFields from "../../components/common/VietnamAddressFields";
import "./AccountPage.css";

type AccountTab = "profile" | "addresses" | "orders";
type OrderFilter = "all" | "active" | "delivered" | "cancelled";

const EMPTY_ADDRESS: CustomerAddressInput = {
  recipient_name: "",
  phone: "",
  address_line: "",
  ward: "",
  district: "",
  province: "",
  is_default: false,
};

const ORDER_STATUS_META: Record<string, { label: string; tone: string }> = {
  pending: { label: "Chờ xác nhận", tone: "warning" },
  confirmed: { label: "Đã xác nhận", tone: "primary" },
  preparing: { label: "Đang chuẩn bị", tone: "info" },
  shipping: { label: "Đang giao", tone: "info" },
  delivered: { label: "Đã giao", tone: "success" },
  cancelled: { label: "Đã hủy", tone: "danger" },
  return_requested: { label: "Yêu cầu đổi trả", tone: "warning" },
  returned: { label: "Đã trả hàng", tone: "secondary" },
};

const PAYMENT_STATUS_META: Record<string, { label: string; tone: string }> = {
  paid: { label: "Đã thanh toán", tone: "success" },
  unpaid: { label: "Chưa thanh toán", tone: "warning" },
  pending: { label: "Chờ thanh toán", tone: "warning" },
  refunded: { label: "Đã hoàn tiền", tone: "secondary" },
  failed: { label: "Thất bại", tone: "danger" },
};

export default function AccountPage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const isCustomer = user?.roles.includes("CUSTOMER") ?? false;

  const [activeTab, setActiveTab] = useState<AccountTab>("profile");
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");

  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [loading, setLoading] = useState(isCustomer);
  const [reloadTick, setReloadTick] = useState(0);

  // Modals & action states
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<number | null>(null);
  const [addressDraft, setAddressDraft] = useState<CustomerAddressInput>(EMPTY_ADDRESS);
  const [deleteTarget, setDeleteTarget] = useState<CustomerAddress | null>(null);
  const [deletingAddress, setDeletingAddress] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [defaultBusyId, setDefaultBusyId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!isCustomer) return;
    let cancelled = false;
    Promise.all([getCustomerAddresses(), getMyOrders()])
      .then(([addressRows, orderRows]) => {
        if (!cancelled) {
          setAddresses(addressRows);
          setOrders(orderRows);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Không tải được dữ liệu tài khoản.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isCustomer, reloadTick]);

  function reloadData() {
    if (!isCustomer) return;
    setLoading(true);
    setReloadTick((t) => t + 1);
  }

  const profileDirty =
    fullName.trim() !== (user?.fullName ?? "").trim() ||
    email.trim() !== (user?.email ?? "").trim() ||
    phone.trim() !== (user?.phone ?? "").trim();

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault();
    setSavingProfile(true);
    setError("");
    setNotice("");
    try {
      await updateMe({ fullName: fullName.trim(), email: email.trim(), phone: phone.trim() || null });
      await refreshUser();
      setNotice("Đã lưu thay đổi thông tin cá nhân.");
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không cập nhật được tài khoản.");
    } finally {
      setSavingProfile(false);
    }
  }

  function resetProfileForm() {
    setFullName(user?.fullName ?? "");
    setEmail(user?.email ?? "");
    setPhone(user?.phone ?? "");
  }

  function openAddressModal(address?: CustomerAddress) {
    setEditingAddressId(address?.id ?? null);
    setAddressDraft(
      address
        ? {
            recipient_name: address.recipient_name,
            phone: address.phone,
            address_line: address.address_line,
            ward: address.ward ?? "",
            district: address.district ?? "",
            province: address.province,
            is_default: address.is_default,
          }
        : {
            ...EMPTY_ADDRESS,
            recipient_name: fullName || user?.fullName || "",
            phone: phone || user?.phone || "",
            is_default: addresses.length === 0,
          },
    );
    setError("");
    setAddressModalOpen(true);
  }

  async function handleSaveAddress(event: FormEvent) {
    event.preventDefault();
    setSavingAddress(true);
    setError("");
    setNotice("");
    try {
      if (editingAddressId) {
        await updateCustomerAddress(editingAddressId, addressDraft);
        setNotice("Đã cập nhật địa chỉ giao hàng.");
      } else {
        await createCustomerAddress(addressDraft);
        setNotice("Đã thêm địa chỉ giao hàng mới.");
      }
      setEditingAddressId(null);
      setAddressModalOpen(false);
      setAddressDraft(EMPTY_ADDRESS);
      reloadData();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không lưu được địa chỉ giao hàng.");
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleMakeDefault(id: number) {
    setDefaultBusyId(id);
    setError("");
    setNotice("");
    try {
      await setDefaultCustomerAddress(id);
      setNotice("Đã cập nhật địa chỉ giao hàng mặc định.");
      reloadData();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không đổi được địa chỉ mặc định.");
    } finally {
      setDefaultBusyId(null);
    }
  }

  async function confirmDeleteAddress() {
    if (!deleteTarget) return;
    setDeletingAddress(true);
    setError("");
    setNotice("");
    try {
      await deleteCustomerAddress(deleteTarget.id);
      setNotice(`Đã xóa địa chỉ của ${deleteTarget.recipient_name}.`);
      setDeleteTarget(null);
      reloadData();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không xóa được địa chỉ.");
      setDeleteTarget(null);
    } finally {
      setDeletingAddress(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/");
  }

  const orderStats = useMemo(() => {
    const total = orders.length;
    const active = orders.filter((o) => ["pending", "confirmed", "preparing", "shipping"].includes(o.status)).length;
    const delivered = orders.filter((o) => o.status === "delivered").length;
    const cancelled = orders.filter((o) => ["cancelled", "returned", "return_requested"].includes(o.status)).length;
    const totalSpent = orders
      .filter((o) => !["cancelled", "returned"].includes(o.status))
      .reduce((sum, o) => sum + Number(o.total ?? 0), 0);
    return { total, active, delivered, cancelled, totalSpent };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === "active") {
      return orders.filter((o) => ["pending", "confirmed", "preparing", "shipping"].includes(o.status));
    }
    if (orderFilter === "delivered") {
      return orders.filter((o) => o.status === "delivered");
    }
    if (orderFilter === "cancelled") {
      return orders.filter((o) => ["cancelled", "returned", "return_requested"].includes(o.status));
    }
    return orders;
  }, [orders, orderFilter]);

  const displayName = user?.fullName || fullName || "Khách hàng";
  const initial = (displayName.trim().split(" ").slice(-1)[0] || displayName).charAt(0).toUpperCase() || "U";

  return (
    <MainLayout>
      <div className="account-page py-4 py-lg-5">
        <Container>
          {/* PROFILE HERO */}
          <section className="account-hero mb-4">
            <Row className="align-items-center g-4">
              <Col xs={12} lg>
                <div className="d-flex align-items-center gap-3">
                  <span className="account-avatar" aria-hidden="true">
                    {initial}
                  </span>
                  <div className="min-w-0">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                      <Badge bg="primary-subtle" text="primary" pill className="px-3 py-1">
                        {isCustomer ? "Thành viên IFM Shop" : "Tài khoản quản trị / nhân sự"}
                      </Badge>
                    </div>
                    <h1 className="h3 fw-bold mb-1 text-truncate">{displayName}</h1>
                    <div className="d-flex flex-wrap align-items-center gap-3 small text-secondary">
                      <span>
                        <i className="bi bi-envelope me-1" aria-hidden="true" />
                        {user?.email || email}
                      </span>
                      {(user?.phone || phone) && (
                        <span>
                          <i className="bi bi-telephone me-1" aria-hidden="true" />
                          {user?.phone || phone}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Col>

              {isCustomer && (
                <Col xs={12} lg="auto">
                  <div className="d-flex flex-wrap gap-2">
                    <div className="account-stat-pill">
                      <div className="account-stat-value">{loading ? "…" : orderStats.total}</div>
                      <div className="account-stat-label">Đơn hàng</div>
                    </div>
                    <div className="account-stat-pill">
                      <div className="account-stat-value">{loading ? "…" : addresses.length}</div>
                      <div className="account-stat-label">Địa chỉ</div>
                    </div>
                    <div className="account-stat-pill">
                      <div className="account-stat-value text-primary">
                        {loading ? "…" : formatPrice(orderStats.totalSpent)}
                      </div>
                      <div className="account-stat-label">Tổng mua sắm</div>
                    </div>
                  </div>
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

          {/* MAIN WORKSPACE */}
          <Row className="g-4 align-items-start">
            {/* LEFT NAVIGATION */}
            <Col xs={12} lg={3}>
              <nav className="account-nav-card" aria-label="Điều hướng tài khoản">
                <button
                  type="button"
                  className={`account-nav-btn ${activeTab === "profile" ? "is-active" : ""}`}
                  onClick={() => setActiveTab("profile")}
                >
                  <span className="d-flex align-items-center gap-2">
                    <i className="bi bi-person-circle" aria-hidden="true" />
                    Hồ sơ cá nhân
                  </span>
                  {profileDirty && <Badge bg="warning" text="dark" pill>Sửa</Badge>}
                </button>

                {isCustomer && (
                  <>
                    <button
                      type="button"
                      className={`account-nav-btn ${activeTab === "addresses" ? "is-active" : ""}`}
                      onClick={() => setActiveTab("addresses")}
                    >
                      <span className="d-flex align-items-center gap-2">
                        <i className="bi bi-geo-alt" aria-hidden="true" />
                        Sổ địa chỉ
                      </span>
                      <Badge bg="secondary-subtle" text="secondary" pill>
                        {addresses.length}
                      </Badge>
                    </button>

                    <button
                      type="button"
                      className={`account-nav-btn ${activeTab === "orders" ? "is-active" : ""}`}
                      onClick={() => setActiveTab("orders")}
                    >
                      <span className="d-flex align-items-center gap-2">
                        <i className="bi bi-bag-check" aria-hidden="true" />
                        Đơn hàng của tôi
                      </span>
                      <Badge bg="secondary-subtle" text="secondary" pill>
                        {orders.length}
                      </Badge>
                    </button>
                  </>
                )}

                <hr className="my-2 d-none d-lg-block" />

                <Link to="/products" className="account-nav-btn text-decoration-none d-none d-lg-flex">
                  <span className="d-flex align-items-center gap-2">
                    <i className="bi bi-phone" aria-hidden="true" />
                    Tiếp tục mua sắm
                  </span>
                  <i className="bi bi-arrow-right small" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  className="account-nav-btn text-danger d-none d-lg-flex"
                  onClick={() => void handleLogout()}
                >
                  <span className="d-flex align-items-center gap-2">
                    <i className="bi bi-box-arrow-right" aria-hidden="true" />
                    Đăng xuất
                  </span>
                </button>
              </nav>
            </Col>

            {/* RIGHT CONTENT */}
            <Col xs={12} lg={9}>
              {/* TAB 1: PROFILE */}
              {activeTab === "profile" && (
                <section className="account-card">
                  <div className="account-card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                    <div>
                      <h2 className="h5 fw-bold mb-1">Thông tin cá nhân</h2>
                      <small className="text-secondary">
                        Quản lý họ tên, email đăng nhập và số điện thoại liên hệ của bạn.
                      </small>
                    </div>
                    {profileDirty && (
                      <Badge bg="warning-subtle" text="warning" pill className="px-3 py-2">
                        Có thay đổi chưa lưu
                      </Badge>
                    )}
                  </div>

                  <div className="p-4">
                    <Form onSubmit={handleSaveProfile}>
                      <Row className="g-3 mb-4">
                        <Col xs={12} md={6}>
                          <Form.Group controlId="profile-name">
                            <Form.Label>Họ và tên</Form.Label>
                            <div className="account-input-wrap">
                              <i className="bi bi-person account-input-icon" aria-hidden="true" />
                              <Form.Control
                                autoComplete="name"
                                required
                                minLength={2}
                                maxLength={150}
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                              />
                            </div>
                          </Form.Group>
                        </Col>

                        <Col xs={12} md={6}>
                          <Form.Group controlId="profile-phone">
                            <Form.Label>Số điện thoại</Form.Label>
                            <div className="account-input-wrap">
                              <i className="bi bi-telephone account-input-icon" aria-hidden="true" />
                              <Form.Control
                                type="tel"
                                autoComplete="tel"
                                maxLength={30}
                                placeholder="Nhập số điện thoại liên hệ"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                              />
                            </div>
                          </Form.Group>
                        </Col>

                        <Col xs={12}>
                          <Form.Group controlId="profile-email">
                            <Form.Label>Email đăng nhập</Form.Label>
                            <div className="account-input-wrap">
                              <i className="bi bi-envelope account-input-icon" aria-hidden="true" />
                              <Form.Control
                                type="email"
                                autoComplete="email"
                                required
                                maxLength={254}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                              />
                            </div>
                            <Form.Text className="text-secondary">
                              Email mới sẽ được sử dụng cho các lần đăng nhập tiếp theo và nhận thông báo đơn hàng.
                            </Form.Text>
                          </Form.Group>
                        </Col>
                      </Row>

                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-3 border-top">
                        <Link to="/forgot-password" className="small fw-semibold text-decoration-none">
                          <i className="bi bi-key me-1" aria-hidden="true" />
                          Đổi hoặc đặt lại mật khẩu
                        </Link>

                        <div className="d-flex gap-2">
                          {profileDirty && (
                            <Button
                              type="button"
                              variant="outline-secondary"
                              className="apple-btn-pill px-3"
                              disabled={savingProfile}
                              onClick={resetProfileForm}
                            >
                              Hoàn tác
                            </Button>
                          )}
                          <Button
                            type="submit"
                            variant="primary"
                            className="apple-btn-pill px-4"
                            disabled={savingProfile || !profileDirty}
                          >
                            {savingProfile ? (
                              <>
                                <Spinner animation="border" size="sm" className="me-2" />
                                Đang lưu...
                              </>
                            ) : (
                              <>
                                <i className="bi bi-check2 me-2" aria-hidden="true" />
                                Lưu thay đổi
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </Form>
                  </div>
                </section>
              )}

              {/* TAB 2: ADDRESSES */}
              {activeTab === "addresses" && isCustomer && (
                <section className="account-card">
                  <div className="account-card-header d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1">Sổ địa chỉ giao hàng</h2>
                      <small className="text-secondary">
                        Lưu sẵn nhiều địa chỉ nhà riêng / công ty để thanh toán nhanh trong 1 chạm.
                      </small>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      className="apple-btn-pill px-4"
                      onClick={() => openAddressModal()}
                    >
                      <i className="bi bi-plus-lg me-2" aria-hidden="true" />
                      Thêm địa chỉ
                    </Button>
                  </div>

                  <div className="p-4">
                    {loading ? (
                      <Placeholder animation="glow">
                        <Placeholder xs={12} className="mb-3 rounded-4" style={{ height: 92 }} />
                        <Placeholder xs={12} className="rounded-4" style={{ height: 92 }} />
                      </Placeholder>
                    ) : addresses.length === 0 ? (
                      <div className="text-center py-5">
                        <i className="bi bi-geo-alt fs-1 text-secondary d-block mb-2" aria-hidden="true" />
                        <h3 className="h6 fw-bold mb-1">Chưa có địa chỉ giao hàng nào</h3>
                        <p className="small text-secondary mb-3">
                          Thêm địa chỉ mặc định để không phải nhập lại mỗi khi đặt mua điện thoại.
                        </p>
                        <Button
                          type="button"
                          variant="primary"
                          className="apple-btn-pill px-4"
                          onClick={() => openAddressModal()}
                        >
                          <i className="bi bi-plus-lg me-2" aria-hidden="true" />
                          Thêm địa chỉ đầu tiên
                        </Button>
                      </div>
                    ) : (
                      <Row className="g-3">
                        {addresses.map((address) => (
                          <Col xs={12} md={6} key={address.id}>
                            <article className={`account-address-card h-100 d-flex flex-column justify-content-between gap-3 ${address.is_default ? "is-default" : ""}`}>
                              <div>
                                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                                  <strong className="text-truncate">{address.recipient_name}</strong>
                                  {address.is_default && (
                                    <Badge bg="primary" pill className="px-3 py-1">
                                      Mặc định
                                    </Badge>
                                  )}
                                </div>
                                <div className="small text-secondary mb-2">
                                  <i className="bi bi-telephone me-1" aria-hidden="true" />
                                  {address.phone}
                                </div>
                                <div className="small">
                                  <i className="bi bi-geo-alt me-1 text-secondary" aria-hidden="true" />
                                  {address.address_line}
                                  {address.ward ? `, ${address.ward}` : ""}
                                  {address.district ? `, ${address.district}` : ""}, {address.province}
                                </div>
                              </div>

                              <div className="d-flex flex-wrap align-items-center gap-2 pt-2 border-top">
                                {!address.is_default && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline-primary"
                                    className="apple-btn-pill px-3"
                                    disabled={defaultBusyId === address.id}
                                    onClick={() => void handleMakeDefault(address.id)}
                                  >
                                    {defaultBusyId === address.id ? (
                                      <Spinner animation="border" size="sm" />
                                    ) : (
                                      "Đặt mặc định"
                                    )}
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline-secondary"
                                  className="apple-btn-pill px-3 ms-auto"
                                  onClick={() => openAddressModal(address)}
                                >
                                  <i className="bi bi-pencil me-1" aria-hidden="true" />
                                  Sửa
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline-danger"
                                  className="apple-btn-pill px-3"
                                  aria-label={`Xóa địa chỉ của ${address.recipient_name}`}
                                  onClick={() => setDeleteTarget(address)}
                                >
                                  <i className="bi bi-trash3" aria-hidden="true" />
                                </Button>
                              </div>
                            </article>
                          </Col>
                        ))}
                      </Row>
                    )}
                  </div>
                </section>
              )}

              {/* TAB 3: ORDERS */}
              {activeTab === "orders" && isCustomer && (
                <section className="account-card">
                  <div className="account-card-header d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1">Đơn hàng của tôi</h2>
                      <small className="text-secondary">
                        Theo dõi trạng thái giao hàng và xem lại chi tiết các sản phẩm đã đặt.
                      </small>
                    </div>
                    <Link to="/orders" className="btn btn-sm btn-outline-primary apple-btn-pill px-3">
                      Xem trang lịch sử đầy đủ
                      <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="p-4">
                    {/* Quick Order Filter Pills */}
                    <div className="d-flex flex-wrap gap-2 mb-4">
                      {(
                        [
                          { id: "all", label: "Tất cả", count: orderStats.total },
                          { id: "active", label: "Đang xử lý", count: orderStats.active },
                          { id: "delivered", label: "Đã giao", count: orderStats.delivered },
                          { id: "cancelled", label: "Hủy / Đổi trả", count: orderStats.cancelled },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          className={`btn btn-sm apple-btn-pill px-3 ${orderFilter === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
                          onClick={() => setOrderFilter(tab.id)}
                        >
                          {tab.label} <span className="ms-1 opacity-75">{tab.count}</span>
                        </button>
                      ))}
                    </div>

                    {loading ? (
                      <Placeholder animation="glow">
                        <Placeholder xs={12} className="mb-3 rounded-4" style={{ height: 84 }} />
                        <Placeholder xs={12} className="rounded-4" style={{ height: 84 }} />
                      </Placeholder>
                    ) : filteredOrders.length === 0 ? (
                      <div className="text-center py-5">
                        <i className="bi bi-bag fs-1 text-secondary d-block mb-2" aria-hidden="true" />
                        <h3 className="h6 fw-bold mb-1">Chưa có đơn hàng nào</h3>
                        <p className="small text-secondary mb-3">
                          {orderFilter === "all"
                            ? "Khám phá các mẫu smartphone mới nhất và đặt đơn đầu tiên ngay hôm nay."
                            : "Không có đơn hàng nào ở trạng thái này."}
                        </p>
                        <Link to="/products" className="btn btn-primary apple-btn-pill px-4">
                          Khám phá điện thoại
                        </Link>
                      </div>
                    ) : (
                      <div className="d-grid gap-3">
                        {filteredOrders.map((order) => {
                          const statusMeta = ORDER_STATUS_META[order.status] ?? { label: order.status, tone: "secondary" };
                          const payMeta = PAYMENT_STATUS_META[order.payment_status] ?? {
                            label: order.payment_status,
                            tone: "secondary",
                          };
                          return (
                            <article key={order.id} className="account-order-card">
                              <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                                <div>
                                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                    <Link to={`/orders/${order.id}`} className="fw-bold text-decoration-none">
                                      {order.order_no}
                                    </Link>
                                    <Badge bg={`${statusMeta.tone}-subtle`} text={statusMeta.tone} pill className="px-3 py-1">
                                      {statusMeta.label}
                                    </Badge>
                                    <Badge bg={`${payMeta.tone}-subtle`} text={payMeta.tone} pill className="px-3 py-1">
                                      {payMeta.label}
                                    </Badge>
                                  </div>
                                  <small className="text-secondary">
                                    <i className="bi bi-calendar3 me-1" aria-hidden="true" />
                                    Ngày đặt: {new Date(order.created_at).toLocaleDateString("vi-VN")}
                                  </small>
                                </div>

                                <div className="d-flex align-items-center gap-3">
                                  <div className="text-end">
                                    <small className="text-secondary d-block">Tổng thanh toán</small>
                                    <span className="account-money text-primary fs-6">
                                      {formatPrice(order.total)}
                                    </span>
                                  </div>
                                  <Link
                                    to={`/orders/${order.id}`}
                                    className="btn btn-sm btn-outline-primary apple-btn-pill px-3"
                                  >
                                    Chi tiết
                                  </Link>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </Col>
          </Row>
        </Container>
      </div>

      {/* ADD / EDIT ADDRESS MODAL */}
      <Modal
        show={addressModalOpen}
        onHide={() => {
          if (!savingAddress) {
            setAddressModalOpen(false);
            setEditingAddressId(null);
            setAddressDraft(EMPTY_ADDRESS);
          }
        }}
        size="lg"
        centered
      >
        <Form onSubmit={handleSaveAddress}>
          <Modal.Header closeButton={!savingAddress}>
            <Modal.Title className="h6 fw-bold">
              <i className="bi bi-geo-alt text-primary me-2" aria-hidden="true" />
              {editingAddressId ? "Chỉnh sửa địa chỉ giao hàng" : "Thêm địa chỉ giao hàng mới"}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row className="g-3">
              <Col xs={12} md={6}>
                <Form.Label className="small fw-semibold">Tên người nhận</Form.Label>
                <Form.Control
                  required
                  minLength={2}
                  maxLength={150}
                  placeholder="Nguyễn Văn A"
                  value={addressDraft.recipient_name}
                  onChange={(e) => setAddressDraft({ ...addressDraft, recipient_name: e.target.value })}
                />
              </Col>
              <Col xs={12} md={6}>
                <Form.Label className="small fw-semibold">Số điện thoại</Form.Label>
                <Form.Control
                  type="tel"
                  required
                  maxLength={30}
                  placeholder="09xx xxx xxx"
                  value={addressDraft.phone}
                  onChange={(e) => setAddressDraft({ ...addressDraft, phone: e.target.value })}
                />
              </Col>
              <VietnamAddressFields
                idPrefix="acc-addr"
                province={addressDraft.province}
                district={addressDraft.district ?? ""}
                ward={addressDraft.ward ?? ""}
                addressLine={addressDraft.address_line}
                onProvinceChange={(val) => setAddressDraft((prev) => ({ ...prev, province: val }))}
                onDistrictChange={(val) => setAddressDraft((prev) => ({ ...prev, district: val }))}
                onWardChange={(val) => setAddressDraft((prev) => ({ ...prev, ward: val }))}
                onAddressLineChange={(val) => setAddressDraft((prev) => ({ ...prev, address_line: val }))}
              />
              <Col xs={12}>
                <Form.Check
                  type="switch"
                  id="addr-default-switch"
                  label="Đặt làm địa chỉ giao hàng mặc định"
                  checked={addressDraft.is_default}
                  onChange={(e) => setAddressDraft({ ...addressDraft, is_default: e.target.checked })}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              disabled={savingAddress}
              onClick={() => {
                setAddressModalOpen(false);
                setEditingAddressId(null);
                setAddressDraft(EMPTY_ADDRESS);
              }}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" className="apple-btn-pill px-4" disabled={savingAddress}>
              {savingAddress ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Đang lưu...
                </>
              ) : (
                "Lưu địa chỉ"
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* DELETE ADDRESS CONFIRMATION MODAL */}
      <Modal
        show={Boolean(deleteTarget)}
        onHide={() => {
          if (!deletingAddress) setDeleteTarget(null);
        }}
        centered
      >
        <Modal.Header closeButton={!deletingAddress}>
          <Modal.Title className="h6 fw-bold">
            <i className="bi bi-trash3 text-danger me-2" aria-hidden="true" />
            Xác nhận xóa địa chỉ
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Bạn có chắc chắn muốn xóa địa chỉ giao hàng của <strong>{deleteTarget?.recipient_name}</strong>?
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            className="apple-btn-pill px-3"
            disabled={deletingAddress}
            onClick={() => setDeleteTarget(null)}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="danger"
            className="apple-btn-pill px-4"
            disabled={deletingAddress}
            onClick={() => void confirmDeleteAddress()}
          >
            {deletingAddress ? <Spinner animation="border" size="sm" /> : "Xác nhận xóa"}
          </Button>
        </Modal.Footer>
      </Modal>
    </MainLayout>
  );
}
