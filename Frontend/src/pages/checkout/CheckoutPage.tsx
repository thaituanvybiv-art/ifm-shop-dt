import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, Badge, Button, Col, Container, Form, Row, Spinner } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { useCart } from "../../hooks/useCart";
import { useAuth } from "../../hooks/useAuth";
import { formatPrice } from "../../utils/formatPrice";
import { createOrder, getShippingMethods } from "../../services/orderService";
import type { CheckoutPayload, ShippingMethod } from "../../services/orderService";
import { getCustomerAddresses } from "../../services/accountService";
import type { CustomerAddress } from "../../services/accountService";
import { resolveImageUrl } from "../../utils/imageUrl";
import VietnamAddressFields from "../../components/common/VietnamAddressFields";
import "./CheckoutPage.css";

export default function CheckoutPage() {
  const { cart, loading: cartLoading, error: cartError, refreshCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isCustomer = Boolean(user?.roles.includes("CUSTOMER"));

  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressLoading, setAddressLoading] = useState(isCustomer);
  const [addressError, setAddressError] = useState("");

  const [shippingMethodId, setShippingMethodId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"vietqr" | "cod">("vietqr");
  const [customerName, setCustomerName] = useState(user?.fullName ?? "");
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? "");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const [ward, setWard] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [customerNote, setCustomerNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function applySavedAddress(addressId: string, addressList: CustomerAddress[]) {
    setSelectedAddressId(addressId);
    const found = addressList.find((item) => String(item.id) === addressId);
    if (!found) {
      setCustomerName(user?.fullName ?? "");
      setCustomerPhone(user?.phone ?? "");
      setAddressLine("");
      setWard("");
      setDistrict("");
      setProvince("");
      return;
    }
    setCustomerName(found.recipient_name);
    setCustomerPhone(found.phone);
    setAddressLine(found.address_line);
    setWard(found.ward ?? "");
    setDistrict(found.district ?? "");
    setProvince(found.province);
  }

  useEffect(() => {
    if (!isCustomer) return;
    let cancelled = false;
    getCustomerAddresses()
      .then((addresses) => {
        if (cancelled) return;
        setSavedAddresses(addresses);
        const preferred = addresses.find((a) => a.is_default) ?? addresses[0];
        if (preferred) {
          setSelectedAddressId(String(preferred.id));
          setCustomerName(preferred.recipient_name);
          setCustomerPhone(preferred.phone);
          setAddressLine(preferred.address_line);
          setWard(preferred.ward ?? "");
          setDistrict(preferred.district ?? "");
          setProvince(preferred.province);
        }
        setAddressError("");
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setAddressError(cause instanceof Error ? cause.message : "Không tải được địa chỉ đã lưu.");
        }
      })
      .finally(() => {
        if (!cancelled) setAddressLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isCustomer]);

  useEffect(() => {
    let cancelled = false;
    getShippingMethods()
      .then((methods) => {
        if (cancelled) return;
        setShippingMethods(methods);
        const standard = methods.find((m) => m.code === "STANDARD") ?? methods[0];
        if (standard) setShippingMethodId(String(standard.id));
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Không thể tải phương thức giao hàng.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function switchToManualAddress() {
    if (selectedAddressId) setSelectedAddressId("");
  }

  const selectedShipping = shippingMethods.find((m) => String(m.id) === shippingMethodId);
  const shippingFee =
    selectedShipping &&
    selectedShipping.free_shipping_threshold !== null &&
    cart.subtotal >= Number(selectedShipping.free_shipping_threshold)
      ? 0
      : Number(selectedShipping?.base_fee ?? 0);

  const grandTotal = cart.subtotal + shippingFee;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!cart.items.length) {
      setError("Giỏ hàng đang trống.");
      return;
    }
    setSubmitting(true);
    const payload: CheckoutPayload = {
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim() || undefined,
      customerPhone: customerPhone.trim(),
      province: province.trim(),
      district: district.trim() || undefined,
      ward: ward.trim() || undefined,
      addressLine: addressLine.trim(),
      shippingMethodId: shippingMethodId ? Number(shippingMethodId) : undefined,
      paymentMethod,
      customerNote: customerNote.trim() || undefined,
    };
    try {
      const order = await createOrder(payload);
      await refreshCart();
      navigate(
        `/order-success?orderId=${order.orderId}&orderNo=${encodeURIComponent(order.orderNo)}&total=${order.total}&payment=${order.paymentMethod}&note=${encodeURIComponent(order.note)}`,
        { replace: true },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tạo đơn hàng.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MainLayout>
      <main className="co-page py-4 py-lg-5">
        <Container>
          {/* BREADCRUMB & PROGRESS */}
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
            <div>
              <nav aria-label="breadcrumb" className="mb-2">
                <ol className="breadcrumb small mb-0">
                  <li className="breadcrumb-item">
                    <Link to="/" className="text-decoration-none">Trang chủ</Link>
                  </li>
                  <li className="breadcrumb-item">
                    <Link to="/cart" className="text-decoration-none">Giỏ hàng</Link>
                  </li>
                  <li className="breadcrumb-item active" aria-current="page">Thanh toán</li>
                </ol>
              </nav>
              <h1 className="h2 fw-bold mb-1">Hoàn tất đơn hàng</h1>
              <p className="text-secondary mb-0">
                Điền thông tin nhận hàng, chọn giao hàng và xác nhận thanh toán an toàn.
              </p>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              <div className="co-progress d-none d-md-inline-flex" aria-label="Tiến trình đặt hàng">
                <span className="co-progress-step is-done">
                  <i className="bi bi-check-circle-fill" aria-hidden="true" />
                  1. Giỏ hàng
                </span>
                <i className="bi bi-chevron-right small opacity-50" aria-hidden="true" />
                <span className="co-progress-step is-active">
                  <i className="bi bi-record-circle-fill" aria-hidden="true" />
                  2. Thanh toán
                </span>
                <i className="bi bi-chevron-right small opacity-50" aria-hidden="true" />
                <span className="co-progress-step">3. Hoàn tất</span>
              </div>

              <Link to="/cart" className="btn btn-sm btn-outline-secondary apple-btn-pill px-3">
                <i className="bi bi-arrow-left me-1" aria-hidden="true" />
                Giỏ hàng
              </Link>
            </div>
          </div>

          {(error || cartError) && (
            <Alert variant="danger" dismissible onClose={() => setError("")} className="rounded-4 mb-4">
              <i className="bi bi-exclamation-circle me-2" aria-hidden="true" />
              {error || cartError}
            </Alert>
          )}

          {cartLoading ? (
            <section className="co-card py-5 text-center">
              <Spinner animation="border" variant="primary" />
              <p className="text-secondary mt-3 mb-0">Đang chuẩn bị thông tin thanh toán...</p>
            </section>
          ) : cart.items.length === 0 ? (
            <section className="co-card py-5 px-4 text-center">
              <i className="bi bi-bag-x fs-1 text-secondary d-block mb-2" aria-hidden="true" />
              <h2 className="h5 fw-bold mb-2">Giỏ hàng đang trống</h2>
              <p className="small text-secondary mb-3">Hãy chọn sản phẩm trước khi tiến hành thanh toán.</p>
              <Link to="/products" className="btn btn-primary apple-btn-pill px-4">
                Tiếp tục mua sắm
              </Link>
            </section>
          ) : (
            <Form onSubmit={handleSubmit}>
              <Row className="g-4 align-items-start">
                {/* LEFT COLUMN: 3 STEPS */}
                <Col xs={12} lg={7}>
                  <div className="d-grid gap-4">
                    {/* STEP 01: RECIPIENT & ADDRESS */}
                    <section className="co-card">
                      <div className="co-card-header">
                        <span className="co-step-badge">01</span>
                        <div>
                          <h2 className="h6 fw-bold mb-0">Thông tin người nhận</h2>
                          <small className="text-secondary">Chọn nhanh từ sổ địa chỉ hoặc nhập địa chỉ giao hàng mới.</small>
                        </div>
                      </div>

                      <div className="p-4">
                        {isCustomer && (
                          <div className="mb-4">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <span className="small fw-bold text-uppercase text-secondary">Sổ địa chỉ đã lưu</span>
                              <Link to="/account" className="small fw-semibold text-decoration-none">
                                <i className="bi bi-gear me-1" aria-hidden="true" />
                                Quản lý địa chỉ
                              </Link>
                            </div>

                            {addressLoading ? (
                              <div className="small text-secondary py-2">
                                <Spinner animation="border" size="sm" variant="primary" className="me-2" />
                                Đang tải địa chỉ đã lưu...
                              </div>
                            ) : addressError ? (
                              <Alert variant="warning" className="py-2 small rounded-3">
                                {addressError} Bạn vẫn có thể nhập địa chỉ bên dưới.
                              </Alert>
                            ) : savedAddresses.length > 0 ? (
                              <Row className="g-2">
                                {savedAddresses.map((addr) => {
                                  const isSelected = selectedAddressId === String(addr.id);
                                  return (
                                    <Col xs={12} md={6} key={addr.id}>
                                      <label className={`co-option h-100 ${isSelected ? "is-selected" : ""}`}>
                                        <Form.Check
                                          type="radio"
                                          name="savedAddress"
                                          className="mt-1"
                                          checked={isSelected}
                                          onChange={() => applySavedAddress(String(addr.id), savedAddresses)}
                                        />
                                        <span className="min-w-0 flex-grow-1">
                                          <span className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                            <strong className="small">{addr.recipient_name}</strong>
                                            {addr.is_default && (
                                              <Badge bg="primary-subtle" text="primary" pill style={{ fontSize: "0.68rem" }}>
                                                Mặc định
                                              </Badge>
                                            )}
                                          </span>
                                          <small className="d-block text-secondary">{addr.phone}</small>
                                          <small className="d-block text-secondary mt-1">
                                            {addr.address_line}
                                            {addr.ward ? `, ${addr.ward}` : ""}
                                            {addr.district ? `, ${addr.district}` : ""}, {addr.province}
                                          </small>
                                        </span>
                                      </label>
                                    </Col>
                                  );
                                })}

                                <Col xs={12} md={6}>
                                  <label className={`co-option h-100 ${selectedAddressId === "" ? "is-selected" : ""}`}>
                                    <Form.Check
                                      type="radio"
                                      name="savedAddress"
                                      className="mt-1"
                                      checked={selectedAddressId === ""}
                                      onChange={() => applySavedAddress("", savedAddresses)}
                                    />
                                    <span>
                                      <strong className="small d-block">Nhập địa chỉ mới</strong>
                                      <small className="text-secondary">Giao tới địa chỉ khác cho đơn này</small>
                                    </span>
                                  </label>
                                </Col>
                              </Row>
                            ) : (
                              <div className="p-3 rounded-4 border d-flex flex-wrap align-items-center justify-content-between gap-2" style={{ background: "var(--co-elevated)" }}>
                                <span className="small text-secondary">
                                  <i className="bi bi-geo-alt me-2" aria-hidden="true" />
                                  Bạn chưa lưu địa chỉ trong tài khoản.
                                </span>
                                <Link to="/account" className="btn btn-sm btn-outline-primary apple-btn-pill px-3">
                                  Thêm trong hồ sơ
                                </Link>
                              </div>
                            )}
                          </div>
                        )}

                        <Row className="g-3">
                          <Col xs={12}>
                            <Form.Label htmlFor="co-name">
                              Họ tên người nhận <span className="text-danger">*</span>
                            </Form.Label>
                            <Form.Control
                              id="co-name"
                              required
                              maxLength={150}
                              autoComplete="name"
                              placeholder="Nguyễn Văn A"
                              value={customerName}
                              onChange={(e) => {
                                switchToManualAddress();
                                setCustomerName(e.target.value);
                              }}
                            />
                          </Col>

                          <Col xs={12} md={6}>
                            <Form.Label htmlFor="co-phone">
                              Số điện thoại <span className="text-danger">*</span>
                            </Form.Label>
                            <Form.Control
                              id="co-phone"
                              type="tel"
                              required
                              maxLength={30}
                              autoComplete="tel"
                              placeholder="09xx xxx xxx"
                              value={customerPhone}
                              onChange={(e) => {
                                switchToManualAddress();
                                setCustomerPhone(e.target.value);
                              }}
                            />
                          </Col>

                          <Col xs={12} md={6}>
                            <Form.Label htmlFor="co-email">Email nhận thông báo</Form.Label>
                            <Form.Control
                              id="co-email"
                              type="email"
                              maxLength={254}
                              autoComplete="email"
                              placeholder="name@example.com"
                              value={customerEmail}
                              onChange={(e) => setCustomerEmail(e.target.value)}
                            />
                          </Col>

                          <VietnamAddressFields
                            idPrefix="co"
                            province={province}
                            district={district}
                            ward={ward}
                            addressLine={addressLine}
                            onProvinceChange={(val) => {
                              switchToManualAddress();
                              setProvince(val);
                            }}
                            onDistrictChange={(val) => {
                              switchToManualAddress();
                              setDistrict(val);
                            }}
                            onWardChange={(val) => {
                              switchToManualAddress();
                              setWard(val);
                            }}
                            onAddressLineChange={(val) => {
                              switchToManualAddress();
                              setAddressLine(val);
                            }}
                          />

                          <Col xs={12}>
                            <Form.Label htmlFor="co-note">
                              Ghi chú cho cửa hàng <span className="text-secondary fw-normal">(tùy chọn)</span>
                            </Form.Label>
                            <Form.Control
                              id="co-note"
                              as="textarea"
                              rows={2}
                              maxLength={1000}
                              placeholder="Ví dụ: giao giờ hành chính, gọi trước khi đến..."
                              value={customerNote}
                              onChange={(e) => setCustomerNote(e.target.value)}
                            />
                          </Col>
                        </Row>
                      </div>
                    </section>

                    {/* STEP 02: SHIPPING METHOD */}
                    <section className="co-card">
                      <div className="co-card-header">
                        <span className="co-step-badge">02</span>
                        <div>
                          <h2 className="h6 fw-bold mb-0">Phương thức giao hàng</h2>
                          <small className="text-secondary">Chọn tốc độ và hình thức nhận hàng phù hợp.</small>
                        </div>
                      </div>

                      <div className="p-4">
                        {shippingMethods.length === 0 ? (
                          <p className="small text-secondary mb-0">Đang áp dụng mức phí giao hàng tiêu chuẩn.</p>
                        ) : (
                          <div className="d-grid gap-2">
                            {shippingMethods.map((method) => {
                              const isSelected = shippingMethodId === String(method.id);
                              const isFree =
                                Number(method.base_fee) === 0 ||
                                (method.free_shipping_threshold !== null &&
                                  cart.subtotal >= Number(method.free_shipping_threshold));
                              return (
                                <label key={method.id} className={`co-option align-items-center ${isSelected ? "is-selected" : ""}`}>
                                  <Form.Check
                                    type="radio"
                                    name="shipping"
                                    checked={isSelected}
                                    onChange={() => setShippingMethodId(String(method.id))}
                                  />
                                  <span className="co-option-icon" aria-hidden="true">
                                    <i className="bi bi-truck" />
                                  </span>
                                  <span className="flex-grow-1 min-w-0">
                                    <strong className="d-block small">{method.name}</strong>
                                    <small className="text-secondary">
                                      {method.description || "Giao hàng tận nơi trên toàn quốc"}
                                      {method.estimated_min_days !== null
                                        ? ` · Dự kiến ${method.estimated_min_days}–${method.estimated_max_days ?? method.estimated_min_days} ngày`
                                        : ""}
                                    </small>
                                  </span>
                                  <strong className={`small co-money text-nowrap ${isFree ? "text-success" : ""}`}>
                                    {isFree ? "Miễn phí" : formatPrice(method.base_fee)}
                                  </strong>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </section>

                    {/* STEP 03: PAYMENT METHOD */}
                    <section className="co-card">
                      <div className="co-card-header">
                        <span className="co-step-badge">03</span>
                        <div>
                          <h2 className="h6 fw-bold mb-0">Phương thức thanh toán</h2>
                          <small className="text-secondary">An toàn, minh bạch và dễ dàng đối soát.</small>
                        </div>
                      </div>

                      <div className="p-4">
                        <div className="d-grid gap-2">
                          <label className={`co-option align-items-center ${paymentMethod === "vietqr" ? "is-selected" : ""}`}>
                            <Form.Check
                              type="radio"
                              name="payment"
                              checked={paymentMethod === "vietqr"}
                              onChange={() => setPaymentMethod("vietqr")}
                            />
                            <span className="co-option-icon" aria-hidden="true">
                              <i className="bi bi-qr-code-scan" />
                            </span>
                            <span className="flex-grow-1">
                              <span className="d-flex flex-wrap align-items-center gap-2">
                                <strong className="small">Thanh toán bằng mã QR (VietQR)</strong>
                                <Badge bg="primary" pill style={{ fontSize: "0.68rem" }}>
                                  Khuyên dùng
                                </Badge>
                              </span>
                              <small className="text-secondary d-block mt-1">
                                Quét mã QR bằng mọi app ngân hàng / ví điện tử — tự điền sẵn số tiền & mã đơn hàng.
                              </small>
                            </span>
                          </label>

                          <label className={`co-option align-items-center ${paymentMethod === "cod" ? "is-selected" : ""}`}>
                            <Form.Check
                              type="radio"
                              name="payment"
                              checked={paymentMethod === "cod"}
                              onChange={() => setPaymentMethod("cod")}
                            />
                            <span className="co-option-icon" aria-hidden="true">
                              <i className="bi bi-cash-coin" />
                            </span>
                            <span className="flex-grow-1">
                              <strong className="d-block small">Thanh toán khi nhận hàng (COD)</strong>
                              <small className="text-secondary">
                                Kiểm tra máy và thanh toán trực tiếp cho nhân viên giao hàng.
                              </small>
                            </span>
                          </label>
                        </div>
                      </div>
                    </section>
                  </div>
                </Col>

                {/* RIGHT COLUMN: STICKY ORDER SUMMARY */}
                <Col xs={12} lg={5}>
                  <aside className="co-card co-summary-sticky">
                    <div className="co-card-header justify-content-between">
                      <div>
                        <span className="small text-primary fw-bold text-uppercase d-block">Đơn hàng của bạn</span>
                        <h2 className="h6 fw-bold mb-0">Chi tiết thanh toán</h2>
                      </div>
                      <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
                        {cart.itemCount} sản phẩm
                      </Badge>
                    </div>

                    <div className="p-4">
                      <div className="co-items-list mb-4">
                        {cart.items.map((item) => {
                          const imgSrc = item.image_url ? resolveImageUrl(item.image_url) : null;
                          const specText = [item.variant_name, item.color, item.ram, item.storage]
                            .filter(Boolean)
                            .join(" · ");
                          return (
                            <div className="co-item" key={item.id}>
                              <div className="co-item-thumb">
                                {imgSrc ? (
                                  <img src={imgSrc} alt={item.product_name} />
                                ) : (
                                  <i className="bi bi-phone text-secondary fs-5" aria-hidden="true" />
                                )}
                                <span className="co-item-qty">{item.quantity}</span>
                              </div>
                              <div className="flex-grow-1 min-w-0">
                                <div className="small fw-semibold text-truncate">{item.product_name}</div>
                                {specText && <small className="text-secondary d-block text-truncate">{specText}</small>}
                              </div>
                              <span className="small co-money text-nowrap">{formatPrice(item.line_total)}</span>
                            </div>
                          );
                        })}
                      </div>

                      <hr className="my-3" />

                      <div className="d-flex justify-content-between small mb-2">
                        <span className="text-secondary">Tạm tính</span>
                        <span className="co-money">{formatPrice(cart.subtotal)}</span>
                      </div>

                      <div className="d-flex justify-content-between small mb-3">
                        <span className="text-secondary">Phí giao hàng</span>
                        <span className={`co-money ${shippingFee === 0 ? "text-success" : ""}`}>
                          {shippingFee === 0 ? "Miễn phí" : formatPrice(shippingFee)}
                        </span>
                      </div>

                      <hr className="my-3" />

                      <div className="d-flex justify-content-between align-items-baseline mb-4">
                        <span className="fw-semibold">Tổng thanh toán</span>
                        <strong className="fs-4 text-primary co-money">{formatPrice(grandTotal)}</strong>
                      </div>

                      <Button
                        type="submit"
                        variant="primary"
                        size="lg"
                        className="w-100 co-submit-btn"
                        disabled={submitting || cart.items.length === 0}
                      >
                        {submitting ? (
                          <>
                            <Spinner animation="border" size="sm" className="me-2" />
                            Đang tạo đơn hàng...
                          </>
                        ) : (
                          <>
                            <i className={`bi ${paymentMethod === "vietqr" ? "bi-qr-code-scan" : "bi-lock-fill"} me-2`} aria-hidden="true" />
                            {paymentMethod === "vietqr" ? "Đặt hàng & Tạo mã QR" : "Đặt hàng ngay"}
                          </>
                        )}
                      </Button>

                      <div className="co-secure-box">
                        <i className="bi bi-shield-check fs-6" aria-hidden="true" />
                        <span>
                          Giá bán và số lượng tồn kho được kiểm tra lại trực tiếp với hệ thống IFM Shop trước khi xác nhận đơn hàng.
                        </span>
                      </div>
                    </div>
                  </aside>
                </Col>
              </Row>
            </Form>
          )}
        </Container>
      </main>
    </MainLayout>
  );
}
