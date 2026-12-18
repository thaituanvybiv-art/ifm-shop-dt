import { useState } from "react";
import type { FormEvent } from "react";
import { Link, NavLink } from "react-router-dom";
import { Badge, Container } from "react-bootstrap";

import { useCart } from "../hooks/useCart";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../contexts/ThemeContext";

interface StoreHeaderProps {
  onSearch: (keyword: string) => void;
}

export default function StoreHeader({ onSearch }: StoreHeaderProps) {
  const [keyword, setKeyword] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const { itemCount } = useCart();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const isDark = theme === "dark";
  const themeLabel = isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối";

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(keyword.trim());
    setSearchOpen(false);
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `ifm-nav-pill ${isActive ? "is-active" : ""}`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `d-flex flex-column align-items-center justify-content-center py-2 text-decoration-none ${isActive ? "text-primary" : "text-secondary"}`;

  const canAdmin = Boolean(user && user.roles.some((role) => ["ADMIN", "SALES", "WAREHOUSE"].includes(role)));

  return (
    <>
      <header className="ifm-header sticky-top">
        {/* THANH THÔNG BÁO MỎNG */}
        <div className="ifm-topbar d-none d-lg-block">
          <Container fluid className="px-3 px-xl-5 d-flex align-items-center justify-content-between gap-3">
            <span><i className="bi bi-patch-check-fill me-2" aria-hidden="true" />Điện thoại chính hãng · Cập nhật giá và tồn kho theo thời gian thực</span>
            <span className="d-flex align-items-center gap-3">
              <Link to="/news">Tin tức</Link>
              <span><i className="bi bi-headset me-1" aria-hidden="true" />Tư vấn chọn máy</span>
            </span>
          </Container>
        </div>

        {/* THANH ĐIỀU HƯỚNG CHÍNH */}
        <Container fluid className="px-3 px-xl-5">
          <div className="ifm-navbar d-flex align-items-center gap-2 gap-lg-3">
            {/* LOGO */}
            <Link to="/" className="ifm-logo d-flex align-items-center gap-2 text-decoration-none flex-shrink-0" aria-label="IFM Shop - Trang chủ">
              <span className="ifm-brand-mark d-inline-flex align-items-center justify-content-center text-white">
                <i className="bi bi-cpu fs-5 lh-1" aria-hidden="true" />
              </span>
              <span className="d-flex flex-column">
                <strong className="ifm-logo-text ifm-header-ink">
                  IFM <span className="text-primary">SHOP</span>
                </strong>
                <small className="ifm-logo-sub d-none d-sm-block">ĐIỆN THOẠI CHÍNH HÃNG</small>
              </span>
            </Link>

            {/* MENU DESKTOP */}
            <nav className="ifm-nav d-none d-lg-flex align-items-center gap-1 ms-lg-3" aria-label="Điều hướng chính">
              <NavLink to="/" end className={navClass}>Trang chủ</NavLink>
              <NavLink to="/categories" className={navClass}>Danh mục</NavLink>
              <NavLink to="/products" className={navClass}>Sản phẩm</NavLink>
              <Link to="/#home-sale" className="ifm-nav-pill ifm-nav-pill--hot">
                <i className="bi bi-fire me-1" aria-hidden="true" />Giảm giá
              </Link>
              <Link to="/#home-best-sellers" className="ifm-nav-pill">Bán chạy</Link>
              <NavLink to="/news" className={navClass}>Tin tức</NavLink>
            </nav>

            {/* TÌM KIẾM DESKTOP */}
            <form className="ifm-search-box d-none d-lg-flex align-items-center ms-auto" onSubmit={handleSearch} role="search">
              <i className="bi bi-search text-secondary ms-3 me-2" aria-hidden="true" />
              <input
                type="search"
                className="ifm-search-input form-control bg-transparent border-0 shadow-none"
                placeholder="Tìm điện thoại, laptop, tivi, phụ kiện..."
                aria-label="Tìm kiếm sản phẩm"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
              />
              <button type="submit" className="ifm-search-button btn fw-semibold px-3 text-nowrap">Tìm</button>
            </form>

            {/* HÀNH ĐỘNG */}
            <div className="ifm-actions d-flex align-items-center gap-1 gap-xl-2 ms-auto ms-lg-0">
              <button
                type="button"
                className="ifm-icon-btn ifm-theme-toggle"
                onClick={toggleTheme}
                aria-label={themeLabel}
                title={themeLabel}
                aria-pressed={isDark}
              >
                <i className={`bi ${isDark ? "bi-sun-fill" : "bi-moon-stars-fill"}`} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="ifm-icon-btn d-lg-none"
                aria-label="Mở tìm kiếm"
                aria-expanded={searchOpen}
                onClick={() => setSearchOpen((current) => !current)}
              >
                <i className="bi bi-search" aria-hidden="true" />
              </button>

              <Link to={user ? "/account" : "/login"} className="ifm-icon-btn ifm-account-btn text-nowrap" aria-label={user ? "Tài khoản" : "Đăng nhập"}>
                <i className="bi bi-person" aria-hidden="true" />
                <span className="d-none d-xl-inline ms-2 small fw-semibold">{user ? "Tài khoản" : "Đăng nhập"}</span>
              </Link>

              {canAdmin && user && (
                <>
                  <Link
                    to={user.roles.includes("ADMIN") ? "/admin" : user.roles.includes("SALES") ? "/admin/orders" : "/admin/inventory"}
                    className="btn btn-primary btn-sm apple-btn-pill text-nowrap d-none d-md-inline-flex align-items-center gap-2"
                  >
                    <i className="bi bi-speedometer2" aria-hidden="true" />
                    Quản trị
                  </Link>
                  <Link
                    to={user.roles.includes("ADMIN") ? "/admin" : user.roles.includes("SALES") ? "/admin/orders" : "/admin/inventory"}
                    className="ifm-icon-btn d-inline-flex d-md-none text-primary"
                    aria-label="Vào trang quản trị"
                    title="Quản trị"
                  >
                    <i className="bi bi-speedometer2" aria-hidden="true" />
                  </Link>
                </>
              )}

              <Link to="/cart" className="ifm-icon-btn position-relative" aria-label={`Giỏ hàng, ${itemCount} sản phẩm`}>
                <i className="bi bi-bag" aria-hidden="true" />
                {itemCount > 0 && (
                  <Badge pill bg="danger" className="ifm-cart-badge">{itemCount > 99 ? "99+" : itemCount}</Badge>
                )}
              </Link>

              {user && (
                <button type="button" className="ifm-icon-btn d-none d-xl-inline-flex" onClick={logout} aria-label="Đăng xuất" title="Đăng xuất">
                  <i className="bi bi-box-arrow-right" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </Container>

        {/* TÌM KIẾM MOBILE */}
        {searchOpen && (
          <Container fluid className="px-3 pb-3 d-lg-none">
            <form className="ifm-search-box d-flex align-items-center" onSubmit={handleSearch} role="search">
              <i className="bi bi-search text-secondary ms-3 me-2" aria-hidden="true" />
              <input
                type="search"
                className="ifm-search-input form-control bg-transparent border-0 shadow-none"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="Tìm điện thoại bạn quan tâm..."
                aria-label="Tìm kiếm sản phẩm"
                autoFocus
              />
              <button type="submit" className="ifm-search-button btn fw-semibold px-3">Tìm</button>
            </form>
          </Container>
        )}
      </header>

      {/* THANH ĐIỀU HƯỚNG MOBILE */}
      <nav className="ifm-mobile-nav d-lg-none fixed-bottom shadow-sm" aria-label="Điều hướng điện thoại">
        <div className="container-fluid">
          <div className="row row-cols-5 text-center g-0">
            <div className="col">
              <NavLink to="/" end className={mobileNavClass}>
                <i className="bi bi-house fs-5" />
                <small>Trang chủ</small>
              </NavLink>
            </div>
            <div className="col">
              <NavLink to="/categories" className={mobileNavClass}>
                <i className="bi bi-collection fs-5" />
                <small>Danh mục</small>
              </NavLink>
            </div>
            <div className="col">
              <NavLink to="/products" className={mobileNavClass}>
                <i className="bi bi-grid fs-5" />
                <small>Sản phẩm</small>
              </NavLink>
            </div>
            <div className="col">
              <NavLink to="/news" className={mobileNavClass}>
                <i className="bi bi-newspaper fs-5" />
                <small>Tin tức</small>
              </NavLink>
            </div>
            <div className="col">
              <NavLink to="/cart" className={mobileNavClass}>
                <span className="position-relative">
                  <i className="bi bi-bag fs-5" />
                  {itemCount > 0 && (
                    <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                      {itemCount > 99 ? "99+" : itemCount}
                    </span>
                  )}
                </span>
                <small>Giỏ hàng</small>
              </NavLink>
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}
