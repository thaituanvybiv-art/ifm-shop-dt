import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, Badge, Button, Col, Container, Modal, ProgressBar, Row, Spinner } from "react-bootstrap";
import { useCart } from "../../hooks/useCart";
import { formatPrice } from "../../utils/formatPrice";
import { resolveImageUrl } from "../../utils/imageUrl";
import MainLayout from "../../layouts/MainLayout";
import "./CartPage.css";

const FREE_SHIPPING_THRESHOLD = 1_000_000;
const BASE_SHIPPING_FEE = 30_000;

export default function CartPage() {
  const {
    cart,
    loading,
    error,
    updateItem,
    removeItem,
    clear,
    refreshCart,
  } = useCart();

  const navigate = useNavigate();
  const [actionError, setActionError] = useState("");
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const freeShippingUnlocked = cart.subtotal >= FREE_SHIPPING_THRESHOLD;
  const remainingForFreeShip = Math.max(0, FREE_SHIPPING_THRESHOLD - cart.subtotal);
  const freeShipProgress = Math.min(100, Math.round((cart.subtotal / FREE_SHIPPING_THRESHOLD) * 100));
  const shippingEstimate = freeShippingUnlocked ? 0 : BASE_SHIPPING_FEE;
  const estimatedTotal = cart.subtotal + shippingEstimate;

  async function runItemAction(action: () => Promise<void>, itemId: number) {
    setActionError("");
    setBusyItemId(itemId);
    try {
      await action();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Không thể cập nhật giỏ hàng.");
    } finally {
      setBusyItemId(null);
    }
  }

  async function confirmClearCart() {
    setClearing(true);
    setActionError("");
    try {
      await clear();
      setClearModalOpen(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Không thể xóa toàn bộ giỏ hàng.");
      setClearModalOpen(false);
    } finally {
      setClearing(false);
    }
  }

  return (
    <MainLayout>
      <main className="cart-page py-4 py-lg-5">
        <Container>
          {/* BREADCRUMB */}
          <nav aria-label="breadcrumb" className="mb-3">
            <ol className="breadcrumb small mb-0">
              <li className="breadcrumb-item">
                <Link to="/" className="text-decoration-none">
                  Trang chủ
                </Link>
              </li>
              <li className="breadcrumb-item active" aria-current="page">
                Giỏ hàng
              </li>
            </ol>
          </nav>

          {/* HEADER */}
          <header className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
            <div>
              <span className="small text-primary fw-bold text-uppercase">
                <i className="bi bi-bag-check me-2" aria-hidden="true" />
                Giỏ hàng của bạn
              </span>
              <h1 className="h2 fw-bold mt-1 mb-1">
                Kiểm tra sản phẩm
                {cart.itemCount > 0 && (
                  <Badge bg="primary-subtle" text="primary" pill className="ms-3 fs-6 align-middle px-3 py-2">
                    {cart.itemCount} sản phẩm
                  </Badge>
                )}
              </h1>
              <p className="text-secondary mb-0">
                Rà soát phiên bản, số lượng và ưu đãi trước khi tiến hành đặt hàng.
              </p>
            </div>

            {cart.items.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline-danger"
                className="apple-btn-pill px-3"
                disabled={loading || clearing}
                onClick={() => setClearModalOpen(true)}
              >
                <i className="bi bi-trash3 me-2" aria-hidden="true" />
                Xóa toàn bộ giỏ
              </Button>
            )}
          </header>

          {/* ERROR BANNER */}
          {(error || actionError) && (
            <Alert
              variant="danger"
              className="rounded-4 d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 mb-4"
            >
              <span>
                <i className="bi bi-exclamation-circle me-2" aria-hidden="true" />
                {actionError || error}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline-danger"
                className="apple-btn-pill px-3 flex-shrink-0"
                onClick={() => void refreshCart()}
                disabled={loading}
              >
                <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
                Thử lại
              </Button>
            </Alert>
          )}

          {/* LOADING */}
          {loading && cart.items.length === 0 ? (
            <section className="cart-card py-5 text-center">
              <Spinner animation="border" variant="primary" />
              <p className="text-secondary mt-3 mb-0">Đang tải giỏ hàng của bạn...</p>
            </section>
          ) : cart.items.length === 0 ? (
            /* EMPTY CART */
            <section className="cart-card py-5 px-4 text-center">
              <div
                className="rounded-circle bg-primary-subtle text-primary d-inline-flex align-items-center justify-content-center mb-4"
                style={{ width: 92, height: 92 }}
              >
                <i className="bi bi-bag-x fs-1" aria-hidden="true" />
              </div>
              <h2 className="h4 fw-bold mb-2">Giỏ hàng của bạn đang trống</h2>
              <p className="text-secondary mx-auto mb-4" style={{ maxWidth: 440 }}>
                Chưa có chiếc điện thoại nào trong giỏ. Hãy khám phá các mẫu smartphone mới nhất cùng nhiều ưu đãi hấp dẫn.
              </p>
              <div className="d-flex flex-wrap justify-content-center gap-2">
                <Link to="/products" className="btn btn-primary btn-lg apple-btn-pill px-4">
                  <i className="bi bi-phone me-2" aria-hidden="true" />
                  Khám phá điện thoại
                  <i className="bi bi-arrow-right ms-2" aria-hidden="true" />
                </Link>
                <Link to="/#home-sale" className="btn btn-outline-secondary btn-lg apple-btn-pill px-4">
                  Xem ưu đãi giảm giá
                </Link>
              </div>
            </section>
          ) : (
            <Row className="g-4 align-items-start">
              {/* LEFT: CART ITEMS */}
              <Col xs={12} lg={8}>
                <section className="cart-card">
                  <div className="cart-card-header d-flex justify-content-between align-items-center gap-3">
                    <h2 className="h6 fw-bold mb-0">
                      <i className="bi bi-bag me-2 text-primary" aria-hidden="true" />
                      Sản phẩm đã chọn ({cart.items.length} dòng)
                    </h2>
                    <Link to="/products" className="small fw-semibold text-decoration-none">
                      <i className="bi bi-plus-lg me-1" aria-hidden="true" />
                      Chọn thêm máy
                    </Link>
                  </div>

                  <div>
                    {cart.items.map((item) => {
                      const productUrl = `/products/${item.product_slug || item.product_id}`;
                      const itemBusy = loading || busyItemId === item.id;
                      const imgSrc = item.image_url ? resolveImageUrl(item.image_url) : null;

                      return (
                        <article key={item.id} className="cart-item-row">
                          <Row className="g-3 align-items-center">
                            {/* THUMBNAIL */}
                            <Col xs={4} sm={3}>
                              <Link to={productUrl} aria-label={`Xem ${item.product_name}`} className="cart-thumb">
                                {imgSrc ? (
                                  <img src={imgSrc} alt={item.product_name} loading="lazy" />
                                ) : (
                                  <i className="bi bi-phone fs-1 text-secondary" aria-hidden="true" />
                                )}
                              </Link>
                            </Col>

                            {/* DETAILS & CONTROLS */}
                            <Col xs={8} sm={9}>
                              <div className="d-flex justify-content-between align-items-start gap-2">
                                <div className="min-w-0">
                                  {item.brand_name && (
                                    <div className="small fw-semibold text-primary text-uppercase mb-1" style={{ fontSize: "0.72rem", letterSpacing: "0.06em" }}>
                                      {item.brand_name}
                                    </div>
                                  )}
                                  <Link
                                    to={productUrl}
                                    className="text-body text-decoration-none fw-bold fs-6 d-block"
                                  >
                                    {item.product_name}
                                  </Link>
                                </div>

                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline-danger"
                                  className="apple-btn-pill px-2 flex-shrink-0"
                                  title="Xóa khỏi giỏ"
                                  aria-label={`Xóa ${item.product_name} khỏi giỏ`}
                                  disabled={itemBusy}
                                  onClick={() => void runItemAction(() => removeItem(item.id), item.id)}
                                >
                                  {busyItemId === item.id ? (
                                    <Spinner animation="border" size="sm" />
                                  ) : (
                                    <i className="bi bi-trash3" aria-hidden="true" />
                                  )}
                                </Button>
                              </div>

                              {/* VARIANT CHIPS */}
                              <div className="d-flex flex-wrap gap-2 mt-2">
                                {item.variant_name && (
                                  <span className="cart-variant-chip">{item.variant_name}</span>
                                )}
                                {item.color && <span className="cart-variant-chip">{item.color}</span>}
                                {item.ram && <span className="cart-variant-chip">{item.ram}</span>}
                              </div>

                              {/* PRICE + STEPPER + LINE TOTAL */}
                              <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mt-3 pt-2">
                                <div>
                                  <small className="text-secondary d-block">Đơn giá</small>
                                  <span className="cart-money">{formatPrice(item.unit_price)}</span>
                                </div>

                                <div>
                                  <div className="cart-stepper" role="group" aria-label={`Số lượng ${item.product_name}`}>
                                    <button
                                      type="button"
                                      className="cart-stepper-btn"
                                      aria-label="Giảm số lượng"
                                      disabled={itemBusy || item.quantity <= 1}
                                      onClick={() =>
                                        void runItemAction(() => updateItem(item.id, item.quantity - 1), item.id)
                                      }
                                    >
                                      <i className="bi bi-dash" aria-hidden="true" />
                                    </button>
                                    <span className="cart-stepper-val">{item.quantity}</span>
                                    <button
                                      type="button"
                                      className="cart-stepper-btn"
                                      aria-label="Tăng số lượng"
                                      disabled={itemBusy || item.quantity >= item.stock_quantity}
                                      onClick={() =>
                                        void runItemAction(() => updateItem(item.id, item.quantity + 1), item.id)
                                      }
                                    >
                                      <i className="bi bi-plus" aria-hidden="true" />
                                    </button>
                                  </div>
                                  <small className="text-secondary d-block text-center mt-1" style={{ fontSize: "0.74rem" }}>
                                    Còn {item.stock_quantity} máy
                                  </small>
                                </div>

                                <div className="text-start text-sm-end ms-sm-auto">
                                  <small className="text-secondary d-block">Thành tiền</small>
                                  <span className="cart-money text-primary fs-6">
                                    {formatPrice(item.line_total)}
                                  </span>
                                </div>
                              </div>
                            </Col>
                          </Row>
                        </article>
                      );
                    })}
                  </div>
                </section>

                <div className="mt-3">
                  <Link to="/products" className="btn btn-outline-secondary apple-btn-pill px-4">
                    <i className="bi bi-arrow-left me-2" aria-hidden="true" />
                    Tiếp tục mua sắm
                  </Link>
                </div>
              </Col>

              {/* RIGHT: STICKY ORDER SUMMARY */}
              <Col xs={12} lg={4}>
                <aside className="cart-card cart-summary-sticky">
                  <div className="cart-card-header">
                    <span className="small text-primary fw-bold text-uppercase">Tóm tắt đơn hàng</span>
                    <h2 className="h5 fw-bold mt-1 mb-0">Thông tin thanh toán</h2>
                  </div>

                  <div className="p-4">
                    {/* FREE SHIPPING PROGRESS */}
                    <div className="cart-shipping-box mb-4">
                      {freeShippingUnlocked ? (
                        <div className="d-flex align-items-center gap-2 small fw-semibold text-success">
                          <i className="bi bi-check-circle-fill fs-6" aria-hidden="true" />
                          <span>Đơn hàng được miễn phí giao hàng!</span>
                        </div>
                      ) : (
                        <>
                          <div className="small mb-2">
                            Mua thêm <strong className="text-primary">{formatPrice(remainingForFreeShip)}</strong> để được{" "}
                            <strong>miễn phí giao hàng</strong>
                          </div>
                          <ProgressBar
                            now={freeShipProgress}
                            variant="primary"
                            style={{ height: 6, borderRadius: 999 }}
                          />
                        </>
                      )}
                    </div>

                    <div className="d-flex justify-content-between align-items-center gap-2 mb-3 small">
                      <span className="text-secondary">Tạm tính ({cart.itemCount} sản phẩm)</span>
                      <span className="cart-money">{formatPrice(cart.subtotal)}</span>
                    </div>

                    <div className="d-flex justify-content-between align-items-center gap-2 mb-3 small">
                      <span className="text-secondary">Phí giao hàng dự kiến</span>
                      <span className={`cart-money ${shippingEstimate === 0 ? "text-success" : ""}`}>
                        {shippingEstimate === 0 ? "Miễn phí" : formatPrice(shippingEstimate)}
                      </span>
                    </div>

                    <hr className="my-3" />

                    <div className="d-flex justify-content-between align-items-baseline gap-2 mb-2">
                      <span className="fw-semibold">Tổng dự kiến</span>
                      <strong className="fs-4 text-primary cart-money">
                        {formatPrice(estimatedTotal)}
                      </strong>
                    </div>

                    <p className="small text-secondary mb-4">
                      Đã bao gồm VAT. Phí vận chuyển cuối cùng được xác nhận ở bước thanh toán.
                    </p>

                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      className="w-100 cart-checkout-btn"
                      onClick={() => navigate("/checkout")}
                      disabled={loading || cart.items.length === 0}
                    >
                      Tiến hành thanh toán
                      <i className="bi bi-arrow-right ms-2" aria-hidden="true" />
                    </Button>

                    <div className="cart-trust-list">
                      <div className="cart-trust-item">
                        <i className="bi bi-shield-check" aria-hidden="true" />
                        <span>Điện thoại chính hãng, bảo hành minh bạch</span>
                      </div>
                      <div className="cart-trust-item">
                        <i className="bi bi-truck" aria-hidden="true" />
                        <span>Giao nhanh toàn quốc, kiểm tra trước khi nhận</span>
                      </div>
                      <div className="cart-trust-item">
                        <i className="bi bi-lock" aria-hidden="true" />
                        <span>Thanh toán an toàn, hỗ trợ COD & chuyển khoản</span>
                      </div>
                    </div>
                  </div>
                </aside>
              </Col>
            </Row>
          )}
        </Container>
      </main>

      {/* CLEAR CART CONFIRMATION MODAL */}
      <Modal
        show={clearModalOpen}
        onHide={() => {
          if (!clearing) setClearModalOpen(false);
        }}
        centered
      >
        <Modal.Header closeButton={!clearing}>
          <Modal.Title className="h6 fw-bold">
            <i className="bi bi-trash3 text-danger me-2" aria-hidden="true" />
            Xóa toàn bộ giỏ hàng
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Bạn có chắc chắn muốn xóa tất cả <strong>{cart.itemCount} sản phẩm</strong> khỏi giỏ hàng hiện tại?
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            className="apple-btn-pill px-3"
            disabled={clearing}
            onClick={() => setClearModalOpen(false)}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="danger"
            className="apple-btn-pill px-4"
            disabled={clearing}
            onClick={() => void confirmClearCart()}
          >
            {clearing ? <Spinner animation="border" size="sm" /> : "Xác nhận xóa"}
          </Button>
        </Modal.Footer>
      </Modal>
    </MainLayout>
  );
}
