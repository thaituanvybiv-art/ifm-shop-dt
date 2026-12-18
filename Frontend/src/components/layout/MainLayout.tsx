import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({
  children,
}: MainLayoutProps) {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = keyword.trim();

    navigate(
      value
        ? `/?q=${encodeURIComponent(value)}#products`
        : "/#products",
    );
  }

  return (
    <div className="min-vh-100 d-flex flex-column bg-light">
      <div className="bg-dark text-white text-center py-2 small">
        IFM Shop · Thiết bị công nghệ cho học tập, công việc và giải trí
      </div>

      <header className="bg-white border-bottom sticky-top">
        <div className="container py-3">
          <div className="row align-items-center g-3">
            <div className="col-6 col-lg-2">
              <Link
                to="/"
                className="d-inline-flex align-items-center gap-2 text-decoration-none"
              >
                <img
                  src="/ifm-symbol.png"
                  alt="IFM"
                  width="42"
                  height="42"
                  className="rounded-3"
                />

                <span>
                  <strong className="d-block text-primary fs-5 lh-1">
                    IFM
                  </strong>
                  <small className="text-secondary">
                    SINCE 2026
                  </small>
                </span>
              </Link>
            </div>

            <div className="col-12 col-lg-7 order-3 order-lg-2">
              <form
                className="input-group"
                onSubmit={handleSearch}
                role="search"
              >
                <input
                  className="form-control"
                  type="search"
                  value={keyword}
                  onChange={(event) =>
                    setKeyword(event.target.value)
                  }
                  placeholder="Tìm laptop, điện thoại, hãng sản xuất..."
                  aria-label="Tìm kiếm sản phẩm"
                />

                <button
                  className="btn btn-primary px-4"
                  type="submit"
                >
                  <i
                    className="bi bi-search me-2"
                    aria-hidden="true"
                  />
                  Tìm kiếm
                </button>
              </form>
            </div>

            <div className="col-6 col-lg-3 order-2 order-lg-3 text-end">
              <span className="d-inline-flex align-items-center gap-2 text-secondary">
                <i
                  className="bi bi-headset fs-4 text-primary"
                  aria-hidden="true"
                />
                <span className="text-start d-none d-xl-inline">
                  <small className="d-block">
                    Hỗ trợ khách hàng
                  </small>
                  <strong className="small text-dark">
                    IFM Shop
                  </strong>
                </span>
              </span>
            </div>
          </div>
        </div>

        <nav className="border-top">
          <div className="container d-flex align-items-center gap-4 py-2 overflow-x-auto">
            <Link
              className="text-dark text-decoration-none small fw-semibold flex-shrink-0"
              to="/"
            >
              <i className="bi bi-house me-2" aria-hidden="true" />
              Trang chủ
            </Link>

            <Link
              className="text-dark text-decoration-none small fw-semibold flex-shrink-0"
              to="/products"
            >
              <i
                className="bi bi-grid me-2"
                aria-hidden="true"
              />
              Sản phẩm
            </Link>

            <Link
              className="text-dark text-decoration-none small fw-semibold flex-shrink-0"
              to="/#categories"
            >
              <i
                className="bi bi-tags me-2"
                aria-hidden="true"
              />
              Danh mục
            </Link>

            <span className="ms-auto small text-secondary text-nowrap d-none d-md-inline">
              Chính hãng · Minh bạch · Tin cậy
            </span>
          </div>
        </nav>
      </header>

      <main className="flex-grow-1">{children}</main>

      <footer className="bg-dark text-white mt-auto">
        <div className="container py-5">
          <div className="row g-4">
            <div className="col-12 col-md-5">
              <Link
                to="/"
                className="text-white text-decoration-none fs-4 fw-bold"
              >
                IFM SHOP
              </Link>

              <p className="text-white-50 small mt-3 mb-0">
                Đồng hành cùng bạn trong thế giới công nghệ.
                Thông tin sản phẩm được tải từ hệ thống cửa hàng.
              </p>
            </div>

            <div className="col-6 col-md-3">
              <h2 className="fs-6 fw-semibold">Mua sắm</h2>

              <Link
                to="/products"
                className="d-block text-white-50 small mb-2"
              >
                Tất cả sản phẩm
              </Link>

              <Link
                to="/#categories"
                className="d-block text-white-50 small"
              >
                Danh mục sản phẩm
              </Link>
            </div>

            <div className="col-6 col-md-4">
              <h2 className="fs-6 fw-semibold">Thông tin</h2>

              <p className="text-white-50 small mb-2">
                Hệ thống bán lẻ thiết bị điện tử.
              </p>

              <p className="text-white-50 small mb-0">
                Dữ liệu và giá bán có thể thay đổi theo tồn kho.
              </p>
            </div>
          </div>

          <hr className="border-secondary my-4" />

          <p className="text-white-50 small mb-0">
            © {new Date().getFullYear()} IFM Shop. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}