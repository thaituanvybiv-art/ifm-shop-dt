import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert, Col, Form, Row, Spinner } from "react-bootstrap";
import MainLayout from "../../layouts/MainLayout";
import { useAuth } from "../../hooks/useAuth";
import "./AuthPages.css";

const CURRENT_YEAR = new Date().getFullYear();

function evaluatePasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "var(--auth-border)" };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;

  if (score <= 1) return { score: 1, label: "Yếu", color: "#ef4444" };
  if (score === 2) return { score: 2, label: "Trung bình", color: "#f59e0b" };
  if (score === 3) return { score: 3, label: "Khá mạnh", color: "#0ea5e9" };
  return { score: 4, label: "Mạnh", color: "#10b981" };
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);
  const hasConfirm = confirmPassword.length > 0;
  const passwordsMatch = hasConfirm && password === confirmPassword;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Mật khẩu phải có ít nhất 8 ký tự.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);

    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
      });

      const prevState = (location.state as { from?: string; reason?: string } | null) ?? {};
      navigate("/login", {
        replace: true,
        state: {
          ...prevState,
          registeredEmail: email.trim(),
          registeredSuccess: true,
        },
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Đăng ký thất bại. Vui lòng thử lại.",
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
              <span className="ifm-auth-eyebrow">Bắt đầu ngay hôm nay</span>
              <h2>
                Khám phá thế giới
                <br />
                <span>smartphone cùng IFM.</span>
              </h2>
              <p>
                Tạo tài khoản miễn phí để nhận ưu đãi thành viên, lưu địa chỉ giao hàng
                và theo dõi toàn bộ đơn đặt hàng tập trung.
              </p>

              <div className="ifm-auth-benefits">
                <div className="ifm-auth-benefit">
                  <span className="ifm-auth-benefit-icon" aria-hidden="true">
                    <i className="bi bi-lightning-charge" />
                  </span>
                  <span>Đặt hàng & thanh toán chỉ trong vài giây</span>
                </div>
                <div className="ifm-auth-benefit">
                  <span className="ifm-auth-benefit-icon" aria-hidden="true">
                    <i className="bi bi-box-seam" />
                  </span>
                  <span>Quản lý lịch sử đơn hàng & bảo hành</span>
                </div>
                <div className="ifm-auth-benefit">
                  <span className="ifm-auth-benefit-icon" aria-hidden="true">
                    <i className="bi bi-person-check" />
                  </span>
                  <span>Đồng bộ giỏ hàng trên mọi thiết bị</span>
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
                <Link to="/login" state={location.state} className="ifm-auth-tab">
                  Đăng nhập
                </Link>
                <Link to="/register" state={location.state} className="ifm-auth-tab is-active" aria-current="page">
                  Tạo tài khoản
                </Link>
              </nav>

              <div className="ifm-auth-heading">
                <h1>Tạo tài khoản</h1>
                <p>Điền thông tin bên dưới để trở thành thành viên IFM Shop.</p>
              </div>

              <Form className="ifm-auth-form" onSubmit={handleSubmit}>
                {error && (
                  <Alert variant="danger" className="mb-3">
                    <i className="bi bi-exclamation-circle me-2" aria-hidden="true" />
                    {error}
                  </Alert>
                )}

                <Row className="g-3 mb-3">
                  <Col xs={12} sm={6}>
                    <Form.Group controlId="register-name">
                      <Form.Label>Họ và tên</Form.Label>
                      <div className="ifm-auth-input-wrap">
                        <i className="bi bi-person ifm-auth-input-icon" aria-hidden="true" />
                        <Form.Control
                          type="text"
                          placeholder="Nguyễn Văn A"
                          required
                          minLength={2}
                          maxLength={150}
                          autoComplete="name"
                          value={fullName}
                          onChange={(event) => setFullName(event.target.value)}
                        />
                      </div>
                    </Form.Group>
                  </Col>

                  <Col xs={12} sm={6}>
                    <Form.Group controlId="register-phone">
                      <Form.Label>
                        Số điện thoại <span className="fw-normal text-secondary">(tùy chọn)</span>
                      </Form.Label>
                      <div className="ifm-auth-input-wrap">
                        <i className="bi bi-telephone ifm-auth-input-icon" aria-hidden="true" />
                        <Form.Control
                          type="tel"
                          placeholder="09xx xxx xxx"
                          maxLength={30}
                          autoComplete="tel"
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                        />
                      </div>
                    </Form.Group>
                  </Col>
                </Row>

                <Form.Group className="mb-3" controlId="register-email">
                  <Form.Label>Địa chỉ email</Form.Label>
                  <div className="ifm-auth-input-wrap">
                    <i className="bi bi-envelope ifm-auth-input-icon" aria-hidden="true" />
                    <Form.Control
                      type="email"
                      placeholder="name@example.com"
                      required
                      maxLength={254}
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                </Form.Group>

                <Form.Group className="mb-3" controlId="register-password">
                  <Form.Label>Mật khẩu</Form.Label>
                  <div className="ifm-auth-input-wrap">
                    <i className="bi bi-lock ifm-auth-input-icon" aria-hidden="true" />
                    <Form.Control
                      className="ifm-auth-password-input"
                      type={showPassword ? "text" : "password"}
                      placeholder="Tối thiểu 8 ký tự"
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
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
                  {password.length > 0 && (
                    <>
                      <div className="ifm-pw-meter" aria-hidden="true">
                        {[1, 2, 3, 4].map((step) => (
                          <span
                            key={step}
                            className="ifm-pw-bar"
                            style={{ backgroundColor: step <= strength.score ? strength.color : undefined }}
                          />
                        ))}
                      </div>
                      <div className="d-flex justify-content-between mt-1">
                        <small className="text-secondary">Tối thiểu 8 ký tự</small>
                        <small style={{ color: strength.color, fontWeight: 600 }}>
                          Độ mạnh: {strength.label}
                        </small>
                      </div>
                    </>
                  )}
                </Form.Group>

                <Form.Group className="mb-4" controlId="register-confirm">
                  <Form.Label>Xác nhận mật khẩu</Form.Label>
                  <div className="ifm-auth-input-wrap">
                    <i className="bi bi-shield-lock ifm-auth-input-icon" aria-hidden="true" />
                    <Form.Control
                      className="ifm-auth-password-input"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Nhập lại mật khẩu"
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                    />
                    <button
                      className="ifm-auth-password-toggle"
                      type="button"
                      aria-label={showConfirmPassword ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                      onClick={() => setShowConfirmPassword((current) => !current)}
                    >
                      <i className={`bi ${showConfirmPassword ? "bi-eye-slash" : "bi-eye"}`} aria-hidden="true" />
                    </button>
                  </div>
                  {hasConfirm && (
                    <small className={`d-block mt-1 fw-medium ${passwordsMatch ? "text-success" : "text-danger"}`}>
                      <i className={`bi ${passwordsMatch ? "bi-check-circle" : "bi-exclamation-circle"} me-1`} aria-hidden="true" />
                      {passwordsMatch ? "Mật khẩu khớp" : "Mật khẩu xác nhận chưa khớp"}
                    </small>
                  )}
                </Form.Group>

                <button className="ifm-auth-submit" type="submit" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner animation="border" size="sm" aria-hidden="true" />
                      Đang tạo tài khoản...
                    </>
                  ) : (
                    <>
                      Tạo tài khoản
                      <i className="bi bi-arrow-right" aria-hidden="true" />
                    </>
                  )}
                </button>

                <div className="ifm-auth-security-note">
                  <i className="bi bi-shield-lock" aria-hidden="true" />
                  <span>
                    Bằng việc đăng ký, thông tin tài khoản của bạn được bảo mật theo chính sách của IFM Shop.
                  </span>
                </div>

                <p className="ifm-auth-switch">
                  Bạn đã có tài khoản?{" "}
                  <Link to="/login" state={location.state}>
                    Đăng nhập ngay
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
