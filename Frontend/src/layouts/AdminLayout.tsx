import { useState } from "react";
import type { ReactNode } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { Button, Offcanvas } from "react-bootstrap";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../contexts/ThemeContext";
import "./AdminLayout.css";

interface AdminLayoutProps {
  children: ReactNode;
  title?: string;
}

const CURRENT_YEAR = new Date().getFullYear();

const menuGroups = [
  {
    title: "Tổng quan",
    items: [
      { label: "Dashboard", path: "/admin", icon: "bi-speedometer2" },
    ],
  },
  {
    title: "Quản lý cửa hàng",
    items: [
      { label: "Sản phẩm", path: "/admin/products", icon: "bi-box-seam" },
      { label: "Sản phẩm trang chủ", path: "/admin/homepage-products", icon: "bi-house-gear" },
      { label: "Danh mục", path: "/admin/categories", icon: "bi-grid" },
      { label: "Thương hiệu", path: "/admin/brands", icon: "bi-award" },
      { label: "Tin tức", path: "/admin/news", icon: "bi-newspaper" },
      { label: "Đơn hàng", path: "/admin/orders", icon: "bi-receipt" },
      { label: "Người dùng", path: "/admin/users", icon: "bi-people" },
      { label: "Chat khách hàng", path: "/admin/chat", icon: "bi-chat-dots" },
    ],
  },
  {
    title: "Quản lý kho",
    items: [
      { label: "Tồn kho", path: "/admin/inventory", icon: "bi-boxes" },
      { label: "Kiểm kê", path: "/admin/stocktakes", icon: "bi-clipboard-check" },
    ],
  },
];

export default function AdminLayout({
  children,
  title = "Quản trị hệ thống",
}: AdminLayoutProps) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const roles = user?.roles ?? [];
  const allowedPaths = roles.includes("ADMIN")
    ? null
    : roles.includes("SALES")
      ? new Set(["/admin/orders", "/admin/users", "/admin/chat"])
      : new Set(["/admin/products", "/admin/orders", "/admin/users", "/admin/chat", "/admin/inventory", "/admin/stocktakes"]);

  const visibleGroups = menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !allowedPaths || allowedPaths.has(item.path)),
    }))
    .filter((group) => group.items.length > 0);

  const adminHome = roles.includes("ADMIN")
    ? "/admin"
    : roles.includes("SALES")
      ? "/admin/orders"
      : "/admin/inventory";

  const isDark = theme === "dark";
  const displayName = user?.fullName || user?.email || "Quản trị viên";
  const initial = displayName.trim().charAt(0).toUpperCase() || "A";

  function isActivePath(path: string) {
    return path === "/admin"
      ? location.pathname === "/admin"
      : location.pathname === path || location.pathname.startsWith(`${path}/`);
  }

  const sidebarNav = (onNavigate?: () => void) => (
    <>
      <div className="admin-sidebar-scroll">
        {visibleGroups.map((group) => (
          <div className="mb-4" key={group.title}>
            <div className="admin-sidebar-group-title">{group.title}</div>
            <nav className="d-flex flex-column gap-1" aria-label={group.title}>
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/admin"}
                  onClick={onNavigate}
                  className={`admin-nav-link ${isActivePath(item.path) ? "is-active" : ""}`}
                >
                  <i className={`bi ${item.icon}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        ))}
      </div>

      <div className="admin-sidebar-footer d-grid gap-2">
        <Link to="/" className="btn btn-outline-secondary btn-sm apple-btn-pill" onClick={onNavigate}>
          <i className="bi bi-arrow-left me-2" aria-hidden="true" />
          Về cửa hàng
        </Link>
        {user && (
          <Button variant="outline-danger" size="sm" className="apple-btn-pill" onClick={() => { onNavigate?.(); logout(); }}>
            <i className="bi bi-box-arrow-right me-2" aria-hidden="true" />
            Đăng xuất
          </Button>
        )}
      </div>
    </>
  );

  return (
    <div className="admin-shell">
      <div className="d-flex">
        {/* SIDEBAR DESKTOP */}
        <aside className="admin-sidebar d-none d-lg-flex flex-column flex-shrink-0">
          <Link to={adminHome} className="admin-sidebar-brand">
            <span className="ifm-brand-mark d-inline-flex align-items-center justify-content-center text-white">
              <i className="bi bi-cpu fs-5 lh-1" aria-hidden="true" />
            </span>
            <span>
              <strong className="d-block fs-6 lh-1">
                IFM <span className="text-primary">SHOP</span>
              </strong>
              <small className="text-secondary" style={{ fontSize: "10px", letterSpacing: "0.08em" }}>
                ADMIN CONSOLE
              </small>
            </span>
          </Link>
          {sidebarNav()}
        </aside>

        {/* MAIN CONTENT */}
        <div className="flex-grow-1 d-flex flex-column min-vh-100" style={{ minWidth: 0 }}>
          <header className="admin-topbar sticky-top">
            <div className="container-fluid px-3 px-md-4 py-3">
              <div className="d-flex align-items-center justify-content-between gap-3">
                <div className="d-flex align-items-center gap-2 min-w-0">
                  <Button
                    type="button"
                    variant="outline-secondary"
                    size="sm"
                    className="d-lg-none rounded-3"
                    aria-label="Mở menu quản trị"
                    onClick={() => setMobileMenuOpen(true)}
                  >
                    <i className="bi bi-list fs-5" aria-hidden="true" />
                  </Button>
                  <div className="min-w-0">
                    <div className="small text-secondary lh-1 mb-1">IFM Shop · Quản trị</div>
                    <h1 className="admin-topbar-title mb-0 text-truncate">{title}</h1>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    className="ifm-icon-btn ifm-theme-toggle"
                    onClick={toggleTheme}
                    aria-label={isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
                    title={isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
                    aria-pressed={isDark}
                  >
                    <i className={`bi ${isDark ? "bi-sun-fill" : "bi-moon-stars-fill"}`} aria-hidden="true" />
                  </button>

                  <Link to="/" className="btn btn-outline-secondary btn-sm apple-btn-pill px-3">
                    <i className="bi bi-shop me-1" aria-hidden="true" />
                    <span className="d-none d-sm-inline">Cửa hàng</span>
                  </Link>

                  <span className="admin-user-chip d-none d-md-inline-flex">
                    <span className="admin-user-dot" aria-hidden="true">{initial}</span>
                    <span className="text-truncate" style={{ maxWidth: 140 }}>{displayName}</span>
                  </span>
                </div>
              </div>
            </div>
          </header>

          <main className="container-fluid flex-grow-1 p-3 p-md-4">
            {children}
          </main>

          <footer className="admin-footer px-4 py-3">
            <small>© {CURRENT_YEAR} IFM Shop — Hệ thống quản trị</small>
          </footer>
        </div>
      </div>

      {/* MOBILE DRAWER */}
      <Offcanvas
        show={mobileMenuOpen}
        onHide={() => setMobileMenuOpen(false)}
        placement="start"
        className="admin-offcanvas"
      >
        <Offcanvas.Header closeButton>
          <Offcanvas.Title className="fs-6 fw-bold">IFM Shop · Quản trị</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body className="d-flex flex-column p-0">
          {sidebarNav(() => setMobileMenuOpen(false))}
        </Offcanvas.Body>
      </Offcanvas>
    </div>
  );
}
