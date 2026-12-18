import { Link } from "react-router-dom";
import { Col, Container, Row } from "react-bootstrap";
import FloatingSupportDock from "../components/common/FloatingSupportDock";
import { useAuth } from "../hooks/useAuth";
import "./StoreFooter.css";

const YEAR = new Date().getFullYear();

const TRUST_ITEMS = [
  {
    icon: "bi-patch-check",
    title: "100% chính hãng",
    desc: "Nguyên seal, bảo hành minh bạch",
  },
  {
    icon: "bi-truck",
    title: "Giao hàng toàn quốc",
    desc: "Kiểm tra máy trước khi nhận",
  },
  {
    icon: "bi-qr-code-scan",
    title: "Thanh toán linh hoạt",
    desc: "Hỗ trợ VietQR & COD tận nơi",
  },
  {
    icon: "bi-chat-dots",
    title: "Tư vấn 8:00 – 22:00",
    desc: "Chat trực tuyến với nhân viên",
  },
] as const;

const SHOP_LINKS = [
  { to: "/", label: "Trang chủ" },
  { to: "/products", label: "Tất cả điện thoại" },
  { to: "/#home-sale", label: "Đang giảm giá" },
  { to: "/#home-new", label: "Hàng mới về" },
  { to: "/#home-best-sellers", label: "Bán chạy nhất" },
  { to: "/news", label: "Tin tức công nghệ" },
] as const;

const BRAND_LINKS = [
  { to: "/products?search=iPhone", label: "Apple iPhone" },
  { to: "/products?search=Samsung", label: "Samsung Galaxy" },
  { to: "/products?search=Xiaomi", label: "Xiaomi" },
  { to: "/products?search=OPPO", label: "OPPO" },
  { to: "/products?search=vivo", label: "vivo" },
  { to: "/products?search=Pixel", label: "Google Pixel" },
] as const;

export default function StoreFooter() {
  const { user } = useAuth();

  const accountLinks = user
    ? [
        { to: "/account", label: "Tài khoản của tôi" },
        { to: "/orders", label: "Lịch sử đơn hàng" },
        { to: "/cart", label: "Giỏ hàng" },
      ]
    : [
        { to: "/login", label: "Đăng nhập" },
        { to: "/register", label: "Tạo tài khoản" },
        { to: "/cart", label: "Giỏ hàng" },
      ];

  return (
    <>
      <footer id="footer" className="ifm-footer mt-auto">
        {/* Trust Highlights */}
        <div className="ifm-footer-trust py-4">
          <Container>
            <Row xs={1} sm={2} lg={4} className="g-3 g-lg-4">
              {TRUST_ITEMS.map((item) => (
                <Col key={item.title}>
                  <div className="ifm-footer-trust-item">
                    <span className="ifm-footer-trust-icon" aria-hidden="true">
                      <i className={`bi ${item.icon}`} />
                    </span>
                    <div>
                      <div className="fw-semibold small text-body-emphasis">{item.title}</div>
                      <div className="ifm-footer-muted" style={{ fontSize: "0.8rem" }}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                </Col>
              ))}
            </Row>
          </Container>
        </div>

        {/* Main Footer Navigation */}
        <Container className="pt-5 pb-4">
          <Row className="g-4 g-lg-5">
            <Col xs={12} lg={4}>
              <Link
                to="/"
                className="d-inline-flex align-items-center gap-2 text-decoration-none mb-3"
                aria-label="IFM Shop - Trang chủ"
              >
                <span className="ifm-footer-brand-mark" aria-hidden="true">
                  <i className="bi bi-cpu" />
                </span>
                <span className="ifm-footer-brand-name">
                  IFM<span className="fw-normal ms-1 text-primary">SHOP</span>
                </span>
              </Link>
              <p className="ifm-footer-muted small mb-3">
                Hệ thống bán lẻ điện thoại di động chính hãng — cập nhật giá bán, phiên bản RAM/ROM và tồn kho theo thời gian thực.
              </p>
              <div className="d-flex flex-column gap-2">
                <a href="tel:18006601" className="ifm-footer-contact-link">
                  <i className="bi bi-telephone-fill" aria-hidden="true" />
                  <span>Hotline tư vấn: <strong>1800 6601</strong> (Miễn phí)</span>
                </a>
                <a href="mailto:support@ifmshop.vn" className="ifm-footer-contact-link">
                  <i className="bi bi-envelope-fill" aria-hidden="true" />
                  <span>support@ifmshop.vn</span>
                </a>
                <div className="ifm-footer-contact-link">
                  <i className="bi bi-clock-fill" aria-hidden="true" />
                  <span>Phục vụ: 8:00 – 22:00 tất cả các ngày</span>
                </div>
              </div>
            </Col>

            <Col xs={6} md={4} lg={2}>
              <h2 className="ifm-footer-title">Khám phá</h2>
              <ul className="list-unstyled mb-0 d-grid gap-2">
                {SHOP_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="ifm-footer-link">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </Col>

            <Col xs={6} md={4} lg={2}>
              <h2 className="ifm-footer-title">Thương hiệu</h2>
              <ul className="list-unstyled mb-0 d-grid gap-2">
                {BRAND_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="ifm-footer-link">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </Col>

            <Col xs={12} md={4} lg={4}>
              <h2 className="ifm-footer-title">Tài khoản &amp; Thanh toán</h2>
              <ul className="list-unstyled d-flex flex-wrap gap-3 mb-3">
                {accountLinks.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="ifm-footer-link">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="small fw-semibold text-body-emphasis mb-2">Phương thức thanh toán</div>
              <div className="d-flex flex-wrap gap-2 mb-3">
                <span className="ifm-footer-chip">
                  <i className="bi bi-qr-code text-primary" aria-hidden="true" />
                  VietQR (MB Bank)
                </span>
                <span className="ifm-footer-chip">
                  <i className="bi bi-cash-coin text-success" aria-hidden="true" />
                  Thanh toán khi nhận hàng (COD)
                </span>
              </div>
              <p className="ifm-footer-muted mb-0" style={{ fontSize: "0.8rem" }}>
                Cần tư vấn nhanh? Nhấn nút <strong>Liên hệ</strong> ở góc dưới bên phải để chat trực tiếp với nhân viên IFM Shop.
              </p>
            </Col>
          </Row>

          <hr className="ifm-footer-divider my-4" />

          <div className="ifm-footer-bottom d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2">
            <p className="ifm-footer-muted small mb-0">
              © {YEAR} IFM Shop — Điện thoại di động chính hãng.
            </p>
            <p className="ifm-footer-muted small mb-0">
              Giá bán và tồn kho được cập nhật trực tiếp theo thời gian thực.
            </p>
          </div>
        </Container>
      </footer>
      <FloatingSupportDock />
    </>
  );
}
