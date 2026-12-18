import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Badge, Button, Col, Container, Row, Spinner } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { useCart } from "../../hooks/useCart";
import { revertOrderToCheckout } from "../../services/orderService";
import { formatPrice } from "../../utils/formatPrice";
import { buildVietQrUrl, VIETQR_CONFIG } from "../../config/paymentConfig";
import "../checkout/CheckoutPage.css";

export default function OrderSuccessPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refreshCart } = useCart();

  const orderId = Number(params.get("orderId") || 0);
  const orderNo = params.get("orderNo") || "";
  const total = Number(params.get("total") || 0);
  const payment = params.get("payment") || "cod";
  const note = params.get("note") || "Đơn hàng đã được tiếp nhận.";

  const [copiedField, setCopiedField] = useState<string>("");
  const [markedTransferred, setMarkedTransferred] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [reverting, setReverting] = useState(false);
  const [revertError, setRevertError] = useState("");

  const isQrPayment = payment === "vietqr" || payment === "bank_transfer";
  const qrImageUrl = isQrPayment && orderNo ? buildVietQrUrl({ amount: total, orderNo }) : "";

  async function handleBackToCheckout() {
    setRevertError("");
    if (Number.isSafeInteger(orderId) && orderId > 0) {
      setReverting(true);
      try {
        await revertOrderToCheckout(orderId);
        await refreshCart();
        navigate("/checkout", { replace: true });
      } catch (cause) {
        setRevertError(cause instanceof Error ? cause.message : "Không thể quay lại trang thanh toán.");
        setReverting(false);
      }
      return;
    }
    navigate("/checkout");
  }

  async function copyText(field: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(""), 2000);
    } catch {
      setCopiedField("");
    }
  }

  return (
    <MainLayout>
      <main className="co-page py-4 py-lg-5">
        <Container>
          <Row className="justify-content-center">
            <Col xs={12} lg={isQrPayment ? 10 : 7}>
              <section className="co-card p-4 p-lg-5">
                {/* HEADER */}
                <div className="text-center mb-4">
                  <div
                    className={`rounded-circle d-inline-flex align-items-center justify-content-center mb-3 ${
                      isQrPayment ? "bg-primary-subtle text-primary" : "bg-success-subtle text-success"
                    }`}
                    style={{ width: 72, height: 72 }}
                  >
                    <i
                      className={`bi ${isQrPayment ? "bi-qr-code-scan" : "bi-check2-circle"} fs-1`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mb-2">
                    <Badge bg={isQrPayment ? "primary-subtle" : "success-subtle"} text={isQrPayment ? "primary" : "success"} pill className="px-3 py-2">
                      {isQrPayment ? "Chờ quét mã thanh toán VietQR" : "Đặt hàng thành công"}
                    </Badge>
                  </div>
                  <h1 className="h3 fw-bold mb-1">
                    {isQrPayment ? "Quét mã QR để hoàn tất thanh toán" : "Cảm ơn bạn đã đặt hàng!"}
                  </h1>
                  <p className="text-secondary mb-0">
                    Mã đơn hàng: <strong className="text-body">{orderNo || "—"}</strong>
                  </p>
                </div>

                {/* VIETQR PAYMENT SECTION */}
                {isQrPayment && orderNo ? (
                  <Row className="g-4 align-items-center my-2">
                    <Col xs={12} md={5} className="text-center">
                      <div
                        className="p-3 rounded-4 border bg-white d-inline-flex flex-column align-items-center shadow-sm"
                        style={{ maxWidth: 290 }}
                      >
                        {!qrFailed && qrImageUrl ? (
                          <img
                            src={qrImageUrl}
                            alt={`Mã VietQR thanh toán đơn ${orderNo}`}
                            className="img-fluid rounded-3"
                            style={{ width: 250, height: "auto" }}
                            onError={() => setQrFailed(true)}
                          />
                        ) : (
                          <div className="p-4 text-center text-secondary small">
                            <i className="bi bi-qr-code fs-1 d-block mb-2" aria-hidden="true" />
                            Không tải được ảnh mã QR. Vui lòng chuyển khoản theo thông tin bên cạnh.
                          </div>
                        )}
                        <small className="text-secondary mt-2">
                          <i className="bi bi-shield-check text-primary me-1" aria-hidden="true" />
                          Chuẩn VietQR · Tự điền số tiền & nội dung
                        </small>
                      </div>
                    </Col>

                    <Col xs={12} md={7}>
                      <div className="p-4 rounded-4 border" style={{ background: "var(--co-elevated)" }}>
                        <h2 className="h6 fw-bold mb-3">Thông tin chuyển khoản nhanh</h2>

                        <div className="d-grid gap-3">
                          <div className="d-flex justify-content-between align-items-center gap-2">
                            <span className="small text-secondary">Ngân hàng</span>
                            <strong className="small text-end">{VIETQR_CONFIG.bankName}</strong>
                          </div>

                          <div className="d-flex justify-content-between align-items-center gap-2">
                            <span className="small text-secondary">Chủ tài khoản</span>
                            <strong className="small text-end">{VIETQR_CONFIG.accountName}</strong>
                          </div>

                          <div className="d-flex justify-content-between align-items-center gap-2">
                            <span className="small text-secondary">Số tài khoản</span>
                            <div className="d-flex align-items-center gap-2">
                              <strong className="co-money">{VIETQR_CONFIG.accountNo}</strong>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline-primary"
                                className="apple-btn-pill py-0 px-2"
                                onClick={() => void copyText("acc", VIETQR_CONFIG.accountNo)}
                              >
                                {copiedField === "acc" ? "Đã chép" : "Sao chép"}
                              </Button>
                            </div>
                          </div>

                          <div className="d-flex justify-content-between align-items-center gap-2">
                            <span className="small text-secondary">Số tiền</span>
                            <div className="d-flex align-items-center gap-2">
                              <strong className="fs-5 text-primary co-money">{formatPrice(total)}</strong>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline-primary"
                                className="apple-btn-pill py-0 px-2"
                                onClick={() => void copyText("amt", String(Math.round(total)))}
                              >
                                {copiedField === "amt" ? "Đã chép" : "Sao chép"}
                              </Button>
                            </div>
                          </div>

                          <div className="d-flex justify-content-between align-items-center gap-2 pt-2 border-top">
                            <span className="small text-secondary">Nội dung CK</span>
                            <div className="d-flex align-items-center gap-2">
                              <Badge bg="warning-subtle" text="warning" className="px-3 py-2 fs-6">
                                {orderNo}
                              </Badge>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline-primary"
                                className="apple-btn-pill py-0 px-2"
                                onClick={() => void copyText("memo", orderNo)}
                              >
                                {copiedField === "memo" ? "Đã chép" : "Sao chép"}
                              </Button>
                            </div>
                          </div>
                        </div>

                        <div className="small text-secondary mt-3 pt-3 border-top">
                          <div><strong>1.</strong> Mở ứng dụng ngân hàng hoặc ví điện tử (Momo, ZaloPay...).</div>
                          <div><strong>2.</strong> Chọn <strong>Quét mã QR</strong> và quét mã bên trái.</div>
                          <div><strong>3.</strong> Kiểm tra đúng số tiền & nội dung <strong>{orderNo}</strong> rồi xác nhận.</div>
                        </div>
                      </div>

                      {revertError && (
                        <Alert variant="danger" className="rounded-4 mt-3 mb-0 small">
                          <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
                          {revertError}
                        </Alert>
                      )}

                      {markedTransferred ? (
                        <Alert variant="success" className="rounded-4 mt-3 mb-0 small">
                          <i className="bi bi-check-circle-fill me-2" aria-hidden="true" />
                          Cảm ơn bạn! Nhân viên IFM Shop sẽ kiểm tra giao dịch và cập nhật trạng thái đơn hàng trong ít phút.
                        </Alert>
                      ) : (
                        <div className="d-grid gap-2 mt-3">
                          <Button
                            type="button"
                            variant="success"
                            className="w-100 apple-btn-pill py-2 fw-semibold"
                            disabled={reverting}
                            onClick={() => setMarkedTransferred(true)}
                          >
                            <i className="bi bi-check2-circle me-2" aria-hidden="true" />
                            Tôi đã chuyển khoản xong
                          </Button>
                          <Button
                            type="button"
                            variant="outline-secondary"
                            className="w-100 apple-btn-pill py-2 fw-semibold"
                            disabled={reverting}
                            onClick={() => void handleBackToCheckout()}
                          >
                            {reverting ? (
                              <>
                                <Spinner animation="border" size="sm" className="me-2" />
                                Đang hoàn lại giỏ hàng...
                              </>
                            ) : (
                              <>
                                <i className="bi bi-arrow-left me-2" aria-hidden="true" />
                                Không mua nữa / Quay lại trang thanh toán
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </Col>
                  </Row>
                ) : (
                  /* COD ORDER SUMMARY */
                  <div className="p-4 rounded-4 border text-center my-4" style={{ background: "var(--co-elevated)" }}>
                    <small className="text-secondary d-block">Tổng thanh toán khi nhận hàng (COD)</small>
                    <strong className="fs-3 text-primary co-money">{formatPrice(total)}</strong>
                    <div className="small text-secondary mt-2">{note}</div>
                  </div>
                )}

                {/* FOOTER ACTIONS */}
                <div className="d-flex flex-wrap justify-content-center gap-2 mt-4 pt-3 border-top">
                  <Link to="/orders" className="btn btn-primary apple-btn-pill px-4">
                    <i className="bi bi-receipt me-2" aria-hidden="true" />
                    Theo dõi đơn hàng
                  </Link>
                  <Link to="/products" className="btn btn-outline-secondary apple-btn-pill px-4">
                    Tiếp tục mua sắm
                  </Link>
                </div>
              </section>
            </Col>
          </Row>
        </Container>
      </main>
    </MainLayout>
  );
}
