import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert, Form, Spinner } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { useAuth } from "../../hooks/useAuth";
import "./AuthPages.css";

const CURRENT_YEAR = new Date().getFullYear();

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const routeState = location.state as {
    from?: string;
    reason?: string;
    registeredEmail?: string;
    registeredSuccess?: boolean;
  } | null;
  const returnTo = routeState?.from || "/";
  const loginNotice =
    routeState?.reason === "cart"
      ? "Đăng nhập hoặc tạo tài khoản để thêm sản phẩm vào giỏ hàng. Sau khi đăng nhập, bạn sẽ quay lại sản phẩm."
      : "";
  const registeredSuccess = Boolean(routeState?.registeredSuccess);

  const [email, setEmail] = useState(routeState?.registeredEmail ?? "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login({
        email: email.trim(),
        password,
      });

      navigate(returnTo, { replace: true });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Đăng nhập thất bại. Vui lòng thử lại.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <MainLayout>
      <main className="ifm-auth-page">
        <section className="ifm-auth-shell">
          <aside className="ifm-auth-aside">
            <Link to="/" className="ifm-auth-brand">
              <span className="ifm-auth-brand-mark" aria-hidden="true">
                <i className="bi bi-cpu-fill" />
              </span>
              <span>
                <span className="ifm-auth-brand-name">IFM SHOP</span>
                <span className="ifm-auth-brand-tagline">ĐIỆN THOẠI CHÍNH HÃNG</span>
              </span>
            </Link>

            <div className="ifm-auth-aside-content">
              <span className="ifm-auth-eyebrow">Chào mừng trở lại</span>
              <h2>
                Công nghệ tốt hơn,
                <br />
                <span>trải nghiệm tốt hơn.</span>
              </h2>
              <p>
                Đăng nhập vào tài khoản IFM Shop để theo dõi đơn hàng theo thời gian thực,
                lưu danh sách yêu thích và thanh toán nhanh hơn.
              </p>

              <div className="ifm-auth-benefits">
                <div className="ifm-auth-benefit">
                  <span className="ifm-auth-benefit-icon" aria-hidden="true">
                    <i className="bi bi-box-seam" />
                  </span>
                  <span>Theo dõi tiến độ giao hàng & lịch sử mua</span>
                </div>
                <div className="ifm-auth-benefit">
                  <span className="ifm-auth-benefit-icon" aria-hidden="true">
                    <i className="bi bi-heart" />
                  </span>
                  <span>Lưu máy yêu thích & so sánh cấu hình</span>
                </div>
                <div className="ifm-auth-benefit">
                  <span className="ifm-auth-benefit-icon" aria-hidden="true">
                    <i className="bi bi-shield-check" />
                  </span>
                  <span>Bảo mật tài khoản & bảo hành chính hãng</span>
                </div>
              </div>
            </div>

            <div className="ifm-auth-aside-footer">
              © {CURRENT_YEAR} IFM Shop. All rights reserved.
            </div>
          </aside>

          <div className="ifm-auth-form-panel">
            <div className="ifm-auth-form-inner">
              <Link to="/" className="ifm-auth-mobile-brand">
                <span className="ifm-auth-brand-mark" aria-hidden="true">
                  <i className="bi bi-cpu-fill" />
                </span>
                <span>
                  <span className="ifm-auth-brand-name">IFM SHOP</span>
                  <span className="ifm-auth-brand-tagline">ĐIỆN THOẠI CHÍNH HÃNG</span>
                </span>
              </Link>

              <nav className="ifm-auth-tabs" aria-label="Chuyển đổi đăng nhập và đăng ký">
                <Link to="/login" state={location.state} className="ifm-auth-tab is-active" aria-current="page">
                  Đăng nhập
                </Link>
                <Link to="/register" state={location.state} className="ifm-auth-tab">
                  Tạo tài khoản
                </Link>
              </nav>

              <div className="ifm-auth-heading">
                <h1>Đăng nhập</h1>
                <p>Nhập email và mật khẩu để tiếp tục mua sắm tại IFM Shop.</p>
              </div>

              <Form className="ifm-auth-form" onSubmit={handleSubmit}>
                {registeredSuccess && (
                  <Alert variant="success" className="mb-3">
                    <i className="bi bi-check-circle-fill me-2" aria-hidden="true" />
                    Đăng ký tài khoản thành công! Vui lòng đăng nhập để tiếp tục.
                  </Alert>
                )}
                {loginNotice && (
                  <Alert variant="info" className="mb-3">
                    <i className="bi bi-person-lock me-2" aria-hidden="true" />
                    {loginNotice}
                  </Alert>
                )}
                {error && (
                  <Alert variant="danger" className="mb-3">
                    <i className="bi bi-exclamation-circle me-2" aria-hidden="true" />
                    {error}
                  </Alert>
                )}

                <Form.Group className="mb-3" controlId="login-email">
                  <Form.Label>Địa chỉ email</Form.Label>
                  <div className="ifm-auth-input-wrap">
                    <i className="bi bi-envelope ifm-auth-input-icon" aria-hidden="true" />
                    <Form.Control
                      type="email"
                      placeholder="name@example.com"
                      autoComplete="email"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                </Form.Group>

                <Form.Group className="mb-2" controlId="login-password">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <Form.Label className="mb-0">Mật khẩu</Form.Label>
                    <Link className="ifm-auth-link" to="/forgot-password">
                      Quên mật khẩu?
                    </Link>
                  </div>
                  <div className="ifm-auth-input-wrap">
                    <i className="bi bi-lock ifm-auth-input-icon" aria-hidden="true" />
                    <Form.Control
                      className="ifm-auth-password-input"
                      type={showPassword ? "text" : "password"}
                      placeholder="Nhập mật khẩu của bạn"
                      autoComplete="current-password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                    <button
                      className="ifm-auth-password-toggle"
                      type="button"
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      onClick={() => setShowPassword((current) => !current)}
                    >
                      <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`} aria-hidden="true" />
                    </button>
                  </div>
                </Form.Group>

                <button className="ifm-auth-submit mt-4" type="submit" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner animation="border" size="sm" aria-hidden="true" />
                      Đang đăng nhập...
                    </>
                  ) : (
                    <>
                      Đăng nhập
                      <i className="bi bi-arrow-right" aria-hidden="true" />
                    </>
                  )}
                </button>

                <div className="ifm-auth-security-note">
                  <i className="bi bi-shield-lock" aria-hidden="true" />
                  <span>
                    Thông tin đăng nhập được bảo vệ qua hệ thống xác thực của IFM Shop.
                  </span>
                </div>

                <p className="ifm-auth-switch">
                  Bạn chưa có tài khoản?{" "}
                  <Link to="/register" state={location.state}>
                    Tạo tài khoản ngay
                  </Link>
                </p>
              </Form>
            </div>
          </div>
        </section>
      </main>
    </MainLayout>
  );
}
