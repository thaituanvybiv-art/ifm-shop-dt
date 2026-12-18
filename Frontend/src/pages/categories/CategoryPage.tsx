
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import MainLayout from "../../layouts/MainLayout";
import { getCategories } from "../../services/categoryService";
import { getProducts } from "../../services/productService";
import type { Category } from "../../types/category";
import type { Product } from "../../types/product";
import { DEMO_CATALOG_MODE, demoCategories, demoProducts } from "../../data/demoCatalog";
import { normalizePhoneText } from "../../utils/phoneCatalog";

function categoryIcon(category: Category): string {
  const text = normalizePhoneText(`${category.name} ${category.slug}`);
  if (text.includes("dien thoai") || text.includes("smartphone")) return "bi-phone";
  if (text.includes("laptop") || text.includes("macbook")) return "bi-laptop";
  if (text.includes("tivi") || text.includes("tv")) return "bi-tv";
  if (text.includes("phu kien") || text.includes("tai nghe") || text.includes("sac")) return "bi-headphones";
  if (text.includes("tablet") || text.includes("may tinh bang") || text.includes("ipad")) return "bi-tablet";
  if (text.includes("dong ho") || text.includes("watch")) return "bi-smartwatch";
  if (text.includes("loa") || text.includes("am thanh")) return "bi-speaker";
  if (text.includes("may anh") || text.includes("camera")) return "bi-camera";
  return "bi-grid";
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [usingDemoData, setUsingDemoData] = useState(false);

  useEffect(() => {
    if (DEMO_CATALOG_MODE) {
      setCategories(demoCategories);
      setProducts(demoProducts.filter((product) => product.status === "active"));
      setUsingDemoData(true);
      setLoading(false);
      return;
    }
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      setError("");

      try {
        const [categoryData, productData] = await Promise.all([
          getCategories(),
          getProducts({ sort: "newest" }),
        ]);

        if (cancelled) return;

        setCategories(categoryData);
        setProducts(productData.filter((product) => product.status === "active"));
        setUsingDemoData(false);
      } catch (cause) {
        if (!cancelled) {
          console.error("Không tải được dữ liệu danh mục.", cause);
          setCategories([]);
          setProducts([]);
          setUsingDemoData(false);
          setError(cause instanceof Error ? cause.message : "Không tải được dữ liệu từ máy chủ.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleCategories = useMemo(() => {
    const normalized = keyword.trim().toLocaleLowerCase("vi");

    return categories.filter((category) =>
      category.name.toLocaleLowerCase("vi").includes(normalized),
    );
  }, [categories, keyword]);

  function countProducts(category: Category) {
    const count = products.filter(
      (product) => String(product.category_id) === String(category.id),
    ).length;
    return count;
  }

  return (
    <MainLayout>
      <main className="bg-body-tertiary min-vh-100">
        <section
          className="text-white"
          style={{
            background:
              "linear-gradient(120deg, #10243a, #174b83 65%, #1769e0)",
          }}
        >
          <div className="container py-5">
            <nav aria-label="breadcrumb" className="mb-4">
              <ol className="breadcrumb small mb-0">
                <li className="breadcrumb-item">
                  <Link to="/" className="link-light text-decoration-none">
                    Trang chủ
                  </Link>
                </li>
                <li className="breadcrumb-item active text-white-50">
                  Danh mục
                </li>
              </ol>
            </nav>

            <div className="row align-items-center g-4">
              <div className="col-lg-8">
                <span className="badge bg-info text-dark rounded-pill mb-3 px-3 py-2">
                  <i className="bi bi-grid me-2" />
                  KHÁM PHÁ IFM SHOP
                </span>

                <h1 className="display-5 fw-bold mb-3">
                  Danh mục sản phẩm công nghệ
                </h1>

                <p className="lead text-white-50 mb-0">
                  Khám phá Điện thoại, Laptop, Tivi, Phụ kiện và các thiết bị điện tử chính hãng tại IFM Shop.
                </p>
              </div>

              <div className="col-lg-4">
                <div className="rounded-4 border border-light border-opacity-25 bg-white bg-opacity-10 p-4">
                  <i className="bi bi-collection display-5 text-info" />
                  <div className="display-5 fw-bold mt-2">
                    {loading ? "..." : categories.length}
                  </div>
                  <div className="text-white-50">Danh mục đang kinh doanh</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="container py-4 py-lg-5">
          {usingDemoData && <div className="alert alert-info small" role="status"><i className="bi bi-info-circle me-2" />Đang bổ sung dữ liệu trưng bày cho giao diện danh mục.</div>}
          <div className="row g-3 align-items-center mb-4">
            <div className="col-12 col-md">
              <h2 className="h4 fw-bold mb-1">Tất cả danh mục</h2>
              <p className="text-secondary mb-0">
                Chọn ngành hàng bạn muốn tìm kiếm.
              </p>
            </div>

            <div className="col-12 col-md-5 col-lg-4">
              <div className="input-group">
                <span className="input-group-text bg-white">
                  <i className="bi bi-search" />
                </span>
                <input
                  className="form-control"
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  placeholder="Tìm danh mục sản phẩm..."
                  aria-label="Tìm danh mục sản phẩm"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Đang tải...</span>
              </div>
              <p className="text-secondary mt-3">Đang tải danh mục...</p>
            </div>
          ) : error ? (
            <div className="alert alert-danger" role="alert">
              <i className="bi bi-exclamation-circle me-2" />
              {error}
              <button
                type="button"
                className="btn btn-sm btn-outline-danger ms-3"
                onClick={() => window.location.reload()}
              >
                Thử lại
              </button>
            </div>
          ) : visibleCategories.length === 0 ? (
            <div className="card border-0 shadow-sm text-center py-5">
              <div className="card-body">
                <i className="bi bi-search display-4 text-secondary" />
                <h3 className="h5 fw-bold mt-3">Không tìm thấy danh mục phù hợp</h3>
                <p className="text-secondary mb-0">
                  Hãy thử từ khóa khác.
                </p>
              </div>
            </div>
          ) : (
            <div className="row row-cols-2 row-cols-md-3 row-cols-xl-4 g-3 g-lg-4">
              {visibleCategories.map((category) => (
                <div className="col" key={category.id}>
                  <Link
                    to={`/products?category=${encodeURIComponent(category.slug)}`}
                    className="card h-100 border-0 shadow-sm rounded-4 text-decoration-none text-body"
                  >
                    <div className="card-body p-3 p-lg-4">
                      <div
                        className="rounded-4 bg-primary-subtle text-primary d-flex align-items-center justify-content-center mb-4"
                        style={{ width: 68, height: 68 }}
                      >
                        <i className={`bi ${categoryIcon(category)} fs-2`} />
                      </div>

                      <h3 className="h5 fw-bold mb-2">{category.name}</h3>

                      <p className="small text-secondary mb-3">
                        {countProducts(category)} sản phẩm
                      </p>

                      <span className="small text-primary fw-semibold">
                        Xem sản phẩm
                        <i className="bi bi-arrow-up-right ms-2" />
                      </span>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-4 p-4 p-lg-5 mt-5 text-white"
            style={{ background: "linear-gradient(120deg, #10243a, #1769e0)" }}
          >
            <div className="row align-items-center g-3">
              <div className="col-lg">
                <h2 className="h4 fw-bold">Bạn đã biết thương hiệu mình cần?</h2>
                <p className="text-white-50 mb-0">
                  Khám phá danh sách thương hiệu có tại IFM Shop.
                </p>
              </div>
              <div className="col-lg-auto">
                <Link to="/products" className="btn btn-info">
                  Xem tất cả sản phẩm
                  <i className="bi bi-arrow-right ms-2" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </MainLayout>
  );
}
