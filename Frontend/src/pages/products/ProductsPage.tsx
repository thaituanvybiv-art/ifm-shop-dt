import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Alert,
  Badge,
  Breadcrumb,
  Button,
  Col,
  Container,
  Form,
  Offcanvas,
  Pagination,
  Row,
  Spinner,
} from "react-bootstrap";

import StoreHeader from "../../layouts/StoreHeader";
import StoreFooter from "../../layouts/StoreFooter";
import ProductCard from "../../components/product/ProductCard";
import { getProducts } from "../../services/productService";
import type { Product, ProductSort } from "../../types/product";
import "../../components/HomeDiscovery.css";

const PAGE_SIZE = 12;

const CORE_CATEGORIES = [
  { slug: "", label: "Tất cả", icon: "bi-grid" },
  { slug: "dien-thoai", label: "Điện thoại", icon: "bi-phone" },
  { slug: "laptop", label: "Laptop", icon: "bi-laptop" },
  { slug: "tivi", label: "Tivi", icon: "bi-tv" },
  { slug: "phu-kien", label: "Phụ kiện", icon: "bi-headphones" },
] as const;

const PRICE_PRESETS = [
  { id: "under-5", label: "Dưới 5 triệu", min: 0, max: 5_000_000 },
  { id: "5-15", label: "5 – 15 triệu", min: 5_000_000, max: 15_000_000 },
  { id: "15-30", label: "15 – 30 triệu", min: 15_000_000, max: 30_000_000 },
  { id: "over-30", label: "Trên 30 triệu", min: 30_000_000, max: Number.POSITIVE_INFINITY },
] as const;

// Bộ lọc đặc thù tự đổi theo danh mục đang chọn
const PHONE_RAM_OPTIONS = ["6GB", "8GB", "12GB", "16GB"];
const PHONE_STORAGE_OPTIONS = ["128GB", "256GB", "512GB", "1TB"];
const LAPTOP_RAM_OPTIONS = ["8GB", "16GB", "32GB"];
const LAPTOP_SSD_OPTIONS = ["256GB", "512GB", "1TB"];
const LAPTOP_CPU_OPTIONS = [
  { id: "apple-m", label: "Apple M", pattern: /apple\s*m\d/i },
  { id: "intel", label: "Intel Core", pattern: /intel\s*core/i },
  { id: "amd", label: "AMD Ryzen", pattern: /ryzen/i },
] as const;
const TV_SIZE_OPTIONS = ["55 inch", "65 inch", "75 inch"];
const TV_TECH_OPTIONS = [
  { id: "qled", label: "QLED", pattern: /qled/i },
  { id: "oled", label: "OLED", pattern: /oled/i },
  { id: "4k", label: "4K / LED", pattern: /4k|led/i },
] as const;

function normalizeText(value: string | null | undefined): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

/** Gom toàn bộ text thông số (specs JSON + variants + tên SP) để khớp bộ lọc đặc thù. */
function productSpecHaystack(product: Product): string {
  const parts: string[] = [product.name, product.description ?? ""];
  if (product.specs) {
    for (const [k, v] of Object.entries(product.specs)) {
      parts.push(`${k} ${v}`);
    }
  }
  for (const v of product.variants ?? []) {
    if (v.ram) parts.push(`ram ${v.ram}`);
    if (v.storage) parts.push(`storage ${v.storage}`);
    if (v.size) parts.push(v.size);
    if (v.variant_name) parts.push(v.variant_name);
  }
  return normalizeText(parts.join(" "));
}

function getEffectivePrice(product: Product): number {
  const sale = Number(product.sale_price);
  const price = Number(product.price);
  if (Number.isFinite(sale) && sale > 0 && sale < price) return sale;
  return Number.isFinite(price) ? price : 0;
}

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Đồng bộ URL query (?category=...&brand=...&q=...)
  const categorySlug = (searchParams.get("category") ?? "").trim().toLowerCase();
  const brandSlug = (searchParams.get("brand") ?? "").trim().toLowerCase();
  const searchQuery = (searchParams.get("q") ?? searchParams.get("search") ?? "").trim();

  const [products, setProducts] = useState<Product[]>([]);
  const [sort, setSort] = useState<ProductSort>("newest");
  const [pricePreset, setPricePreset] = useState("");
  const [minPriceInput, setMinPriceInput] = useState("");
  const [maxPriceInput, setMaxPriceInput] = useState("");

  // Bộ lọc đặc thù theo ngành hàng
  const [ramFilter, setRamFilter] = useState("");
  const [storageFilter, setStorageFilter] = useState("");
  const [cpuFilter, setCpuFilter] = useState("");
  const [tvSizeFilter, setTvSizeFilter] = useState("");
  const [tvTechFilter, setTvTechFilter] = useState("");

  const [page, setPage] = useState(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Reset bộ lọc đặc thù & phân trang khi đổi danh mục từ URL hoặc tab
  const [prevCategory, setPrevCategory] = useState(categorySlug);
  if (prevCategory !== categorySlug) {
    setPrevCategory(categorySlug);
    setRamFilter("");
    setStorageFilter("");
    setCpuFilter("");
    setTvSizeFilter("");
    setTvTechFilter("");
    setPage(1);
  }

  // Gọi API Backend theo category_slug, q và sort (lọc thương hiệu ở client để danh sách hãng luôn đúng theo danh mục)
  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      setLoading(true);
      setError("");
      try {
        const list = await getProducts({
          categorySlug: categorySlug || undefined,
          q: searchQuery || undefined,
          sort,
        });
        if (!cancelled) setProducts(list);
      } catch (err) {
        if (!cancelled) {
          setProducts([]);
          setError(err instanceof Error ? err.message : "Không tải được danh sách sản phẩm.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProducts();
    return () => {
      cancelled = true;
    };
  }, [categorySlug, searchQuery, sort]);

  // Chỉ hiện các thương hiệu có sản phẩm thuộc danh mục đang chọn
  const availableBrands = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; count: number }>();
    for (const p of products) {
      const slug = (p.brand_slug || "").trim().toLowerCase();
      const name = (p.brand_name || "").trim();
      if (!slug || !name || slug === "chua-xac-dinh") continue;
      const existing = map.get(slug);
      if (existing) existing.count += 1;
      else map.set(slug, { slug, name, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
  }, [products]);

  // Lọc sản phẩm theo thương hiệu, khoảng giá và bộ lọc đặc thù của từng ngành hàng
  const filteredProducts = useMemo(() => {
    const preset = PRICE_PRESETS.find((item) => item.id === pricePreset);
    const minVal = minPriceInput.trim() ? Number(minPriceInput) : preset ? preset.min : null;
    const maxVal = maxPriceInput.trim() ? Number(maxPriceInput) : preset && Number.isFinite(preset.max) ? preset.max : null;

    return products.filter((product) => {
      // Lọc thương hiệu (khớp theo slug hoặc tên)
      if (brandSlug) {
        const pBrandSlug = (product.brand_slug || "").toLowerCase();
        const pBrandName = normalizeText(product.brand_name);
        if (pBrandSlug !== brandSlug && pBrandName !== brandSlug) return false;
      }

      // Lọc khoảng giá
      const price = getEffectivePrice(product);
      if (minVal !== null && Number.isFinite(minVal) && price < minVal) return false;
      if (maxVal !== null && Number.isFinite(maxVal) && price > maxVal) return false;

      // Bộ lọc đặc thù theo danh mục
      if (ramFilter || storageFilter || cpuFilter || tvSizeFilter || tvTechFilter) {
        const hay = productSpecHaystack(product);

        if (categorySlug === "dien-thoai") {
          if (ramFilter) {
            const target = normalizeText(ramFilter);
            const hasVariantRam = (product.variants ?? []).some((v) => normalizeText(v.ram) === target);
            if (!hasVariantRam && !hay.includes(target)) return false;
          }
          if (storageFilter) {
            const target = normalizeText(storageFilter);
            const hasVariantStorage = (product.variants ?? []).some((v) => normalizeText(v.storage) === target);
            if (!hasVariantStorage && !hay.includes(target)) return false;
          }
        } else if (categorySlug === "laptop") {
          if (ramFilter && !hay.includes(normalizeText(ramFilter))) return false;
          if (storageFilter && !hay.includes(normalizeText(storageFilter))) return false;
          if (cpuFilter) {
            const cpuOpt = LAPTOP_CPU_OPTIONS.find((item) => item.id === cpuFilter);
            if (cpuOpt && !cpuOpt.pattern.test(hay)) return false;
          }
        } else if (categorySlug === "tivi") {
          if (tvSizeFilter && !hay.includes(normalizeText(tvSizeFilter))) return false;
          if (tvTechFilter) {
            const techOpt = TV_TECH_OPTIONS.find((item) => item.id === tvTechFilter);
            if (techOpt && !techOpt.pattern.test(hay)) return false;
          }
        }
      }

      return true;
    });
  }, [
    products,
    brandSlug,
    pricePreset,
    minPriceInput,
    maxPriceInput,
    categorySlug,
    ramFilter,
    storageFilter,
    cpuFilter,
    tvSizeFilter,
    tvTechFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeCategoryMeta = CORE_CATEGORIES.find((c) => c.slug === categorySlug) ?? CORE_CATEGORIES[0];

  const hasActiveFilters = Boolean(
    categorySlug ||
      brandSlug ||
      searchQuery ||
      pricePreset ||
      minPriceInput ||
      maxPriceInput ||
      ramFilter ||
      storageFilter ||
      cpuFilter ||
      tvSizeFilter ||
      tvTechFilter,
  );

  function updateQueryParam(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    next.delete("search");
    for (const [key, val] of Object.entries(updates)) {
      if (val) next.set(key, val);
      else next.delete(key);
    }
    setSearchParams(next);
    setPage(1);
  }

  function handleSelectCategory(slug: string) {
    // Đổi danh mục sẽ tự bỏ brand cũ để tránh xung đột hãng giữa các ngành hàng
    updateQueryParam({ category: slug || null, brand: null });
  }

  function handleSelectBrand(slug: string) {
    updateQueryParam({ brand: brandSlug === slug ? null : slug });
  }

  function handleHeaderSearch(keyword: string) {
    updateQueryParam({ q: keyword || null });
  }

  function handleClearAllFilters() {
    setSearchParams({});
    setSort("newest");
    setPricePreset("");
    setMinPriceInput("");
    setMaxPriceInput("");
    setRamFilter("");
    setStorageFilter("");
    setCpuFilter("");
    setTvSizeFilter("");
    setTvTechFilter("");
    setPage(1);
  }

  const filterSidebarContent = (
    <div className="d-flex flex-column gap-4">
      {/* Thương hiệu theo danh mục */}
      <div>
        <div className="ifm-filter-group-title">
          Thương hiệu {categorySlug ? `(${activeCategoryMeta.label})` : ""}
        </div>
        {availableBrands.length === 0 ? (
          <div className="small text-body-secondary">Không có thương hiệu khả dụng</div>
        ) : (
          <div className="d-flex flex-wrap gap-2">
            {availableBrands.map((b) => (
              <button
                key={b.slug}
                type="button"
                className={`ifm-filter-chip ${brandSlug === b.slug ? "is-active" : ""}`}
                onClick={() => handleSelectBrand(b.slug)}
              >
                {b.name}
                <span className="ms-1 opacity-75">({b.count})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Khoảng giá */}
      <div>
        <div className="ifm-filter-group-title">Khoảng giá</div>
        <div className="d-flex flex-wrap gap-2 mb-2">
          {PRICE_PRESETS.map((range) => (
            <button
              key={range.id}
              type="button"
              className={`ifm-filter-chip ${pricePreset === range.id ? "is-active" : ""}`}
              onClick={() => {
                setPricePreset(pricePreset === range.id ? "" : range.id);
                setMinPriceInput("");
                setMaxPriceInput("");
                setPage(1);
              }}
            >
              {range.label}
            </button>
          ))}
        </div>
        <div className="d-flex align-items-center gap-2 mt-2">
          <Form.Control
            size="sm"
            type="number"
            min={0}
            step={500000}
            placeholder="Từ (₫)"
            value={minPriceInput}
            onChange={(e) => {
              setMinPriceInput(e.target.value);
              setPricePreset("");
              setPage(1);
            }}
          />
          <span className="text-body-secondary">–</span>
          <Form.Control
            size="sm"
            type="number"
            min={0}
            step={500000}
            placeholder="Đến (₫)"
            value={maxPriceInput}
            onChange={(e) => {
              setMaxPriceInput(e.target.value);
              setPricePreset("");
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Bộ lọc đặc thù: ĐIỆN THOẠI */}
      {categorySlug === "dien-thoai" && (
        <>
          <div>
            <div className="ifm-filter-group-title">RAM</div>
            <div className="d-flex flex-wrap gap-2">
              {PHONE_RAM_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`ifm-filter-chip ${ramFilter === opt ? "is-active" : ""}`}
                  onClick={() => {
                    setRamFilter(ramFilter === opt ? "" : opt);
                    setPage(1);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="ifm-filter-group-title">Dung lượng bộ nhớ</div>
            <div className="d-flex flex-wrap gap-2">
              {PHONE_STORAGE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`ifm-filter-chip ${storageFilter === opt ? "is-active" : ""}`}
                  onClick={() => {
                    setStorageFilter(storageFilter === opt ? "" : opt);
                    setPage(1);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Bộ lọc đặc thù: LAPTOP */}
      {categorySlug === "laptop" && (
        <>
          <div>
            <div className="ifm-filter-group-title">RAM</div>
            <div className="d-flex flex-wrap gap-2">
              {LAPTOP_RAM_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`ifm-filter-chip ${ramFilter === opt ? "is-active" : ""}`}
                  onClick={() => {
                    setRamFilter(ramFilter === opt ? "" : opt);
                    setPage(1);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="ifm-filter-group-title">Ổ cứng SSD</div>
            <div className="d-flex flex-wrap gap-2">
              {LAPTOP_SSD_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`ifm-filter-chip ${storageFilter === opt ? "is-active" : ""}`}
                  onClick={() => {
                    setStorageFilter(storageFilter === opt ? "" : opt);
                    setPage(1);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="ifm-filter-group-title">Vi xử lý (CPU)</div>
            <div className="d-flex flex-wrap gap-2">
              {LAPTOP_CPU_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`ifm-filter-chip ${cpuFilter === opt.id ? "is-active" : ""}`}
                  onClick={() => {
                    setCpuFilter(cpuFilter === opt.id ? "" : opt.id);
                    setPage(1);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Bộ lọc đặc thù: TIVI */}
      {categorySlug === "tivi" && (
        <>
          <div>
            <div className="ifm-filter-group-title">Kích thước màn hình</div>
            <div className="d-flex flex-wrap gap-2">
              {TV_SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`ifm-filter-chip ${tvSizeFilter === opt ? "is-active" : ""}`}
                  onClick={() => {
                    setTvSizeFilter(tvSizeFilter === opt ? "" : opt);
                    setPage(1);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="ifm-filter-group-title">Độ phân giải / Công nghệ</div>
            <div className="d-flex flex-wrap gap-2">
              {TV_TECH_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`ifm-filter-chip ${tvTechFilter === opt.id ? "is-active" : ""}`}
                  onClick={() => {
                    setTvTechFilter(tvTechFilter === opt.id ? "" : opt.id);
                    setPage(1);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {hasActiveFilters && (
        <Button
          variant="outline-secondary"
          size="sm"
          className="rounded-pill w-100"
          onClick={handleClearAllFilters}
        >
          <i className="bi bi-arrow-counterclockwise me-1" aria-hidden="true" />
          Xóa bộ lọc
        </Button>
      )}
    </div>
  );

  return (
    <div className="d-flex flex-column min-vh-100 bg-body-tertiary">
      <StoreHeader onSearch={handleHeaderSearch} />

      <main className="flex-grow-1 py-4">
        <Container className="px-3 px-lg-4">
          <Breadcrumb className="small mb-3">
            <Breadcrumb.Item linkAs={Link} linkProps={{ to: "/" }}>
              Trang chủ
            </Breadcrumb.Item>
            <Breadcrumb.Item active>{activeCategoryMeta.label}</Breadcrumb.Item>
          </Breadcrumb>

          {/* Thanh chọn danh mục dạng pill */}
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
            <div>
              <h1 className="h3 fw-bold mb-1">
                {searchQuery
                  ? `Kết quả tìm kiếm: “${searchQuery}”`
                  : categorySlug
                    ? activeCategoryMeta.label
                    : "Tất cả sản phẩm điện tử"}
              </h1>
              <p className="small text-body-secondary mb-0">
                Hiển thị <strong>{filteredProducts.length}</strong> sản phẩm chính hãng
                {brandSlug ? ` · Thương hiệu: ${brandSlug.toUpperCase()}` : ""}
              </p>
            </div>

            <div className="ifm-cat-pills-bar" role="tablist" aria-label="Chọn danh mục sản phẩm">
              {CORE_CATEGORIES.map((cat) => (
                <button
                  key={cat.slug || "all"}
                  type="button"
                  role="tab"
                  aria-selected={categorySlug === cat.slug}
                  className={`ifm-cat-pill-btn ${categorySlug === cat.slug ? "is-active" : ""}`}
                  onClick={() => handleSelectCategory(cat.slug)}
                >
                  <i className={`bi ${cat.icon}`} aria-hidden="true" />
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <Row className="g-4 align-items-start">
            {/* Cột bộ lọc Desktop (gọn gàng, không che sản phẩm khi cuộn) */}
            <Col lg={3} className="d-none d-lg-block">
              <div className="ifm-filter-card p-3 p-xl-4">
                <div className="d-flex align-items-center justify-content-between mb-3 pb-2 border-bottom">
                  <span className="fw-bold small d-inline-flex align-items-center gap-2">
                    <i className="bi bi-sliders2 text-primary" aria-hidden="true" />
                    Bộ lọc sản phẩm
                  </span>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none"
                      onClick={handleClearAllFilters}
                    >
                      Xóa tất cả
                    </button>
                  )}
                </div>
                {filterSidebarContent}
              </div>
            </Col>

            {/* Cột danh sách sản phẩm */}
            <Col xs={12} lg={9}>
              {/* Thanh công cụ sắp xếp & nút mở bộ lọc Mobile */}
              <div className="ifm-filter-card px-3 py-2 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <Button
                    variant="outline-primary"
                    size="sm"
                    className="d-lg-none rounded-pill px-3"
                    onClick={() => setShowMobileFilters(true)}
                  >
                    <i className="bi bi-sliders2 me-1" aria-hidden="true" />
                    Bộ lọc
                  </Button>

                  {brandSlug && (
                    <Badge bg="primary" pill className="d-inline-flex align-items-center gap-1 px-2 py-1">
                      Hãng: {brandSlug.toUpperCase()}
                      <button
                        type="button"
                        className="btn-close btn-close-white ms-1"
                        style={{ fontSize: "0.55rem" }}
                        aria-label="Bỏ lọc hãng"
                        onClick={() => updateQueryParam({ brand: null })}
                      />
                    </Badge>
                  )}

                  {hasActiveFilters && (
                    <Button
                      variant="link"
                      size="sm"
                      className="text-decoration-none p-0 ms-1"
                      onClick={handleClearAllFilters}
                    >
                      Xóa bộ lọc
                    </Button>
                  )}
                </div>

                <div className="d-flex align-items-center gap-2 ms-auto">
                  <span className="small text-body-secondary text-nowrap">Sắp xếp:</span>
                  <Form.Select
                    size="sm"
                    style={{ width: "auto" }}
                    aria-label="Sắp xếp sản phẩm"
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value as ProductSort);
                      setPage(1);
                    }}
                  >
                    <option value="newest">Mới nhất</option>
                    <option value="price_asc">Giá: Thấp đến cao</option>
                    <option value="price_desc">Giá: Cao đến thấp</option>
                  </Form.Select>
                </div>
              </div>

              {loading ? (
                <div className="ifm-filter-card text-center py-5">
                  <Spinner animation="border" variant="primary" />
                  <p className="text-body-secondary small mt-3 mb-0">Đang tải sản phẩm...</p>
                </div>
              ) : error ? (
                <Alert variant="danger" className="rounded-4">
                  {error}
                </Alert>
              ) : pagedProducts.length === 0 ? (
                <div className="ifm-filter-card text-center py-5 px-3">
                  <i className="bi bi-box-seam fs-1 text-body-secondary opacity-50 d-block mb-2" aria-hidden="true" />
                  <h2 className="h5 fw-bold mb-1">Không tìm thấy sản phẩm phù hợp</h2>
                  <p className="small text-body-secondary mb-3">
                    Thử bỏ bớt tiêu chí lọc hoặc chuyển sang danh mục khác.
                  </p>
                  <Button variant="primary" size="sm" className="rounded-pill px-4" onClick={handleClearAllFilters}>
                    Xóa bộ lọc
                  </Button>
                </div>
              ) : (
                <>
                  <Row xs={2} md={3} className="g-3">
                    {pagedProducts.map((product) => (
                      <Col key={product.id}>
                        <ProductCard product={product} />
                      </Col>
                    ))}
                  </Row>

                  {totalPages > 1 && (
                    <div className="d-flex justify-content-center mt-4">
                      <Pagination className="mb-0">
                        <Pagination.Prev disabled={safePage <= 1} onClick={() => setPage(safePage - 1)} />
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                          <Pagination.Item key={p} active={p === safePage} onClick={() => setPage(p)}>
                            {p}
                          </Pagination.Item>
                        ))}
                        <Pagination.Next disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)} />
                      </Pagination>
                    </div>
                  )}
                </>
              )}
            </Col>
          </Row>
        </Container>
      </main>

      {/* Offcanvas bộ lọc trên Mobile */}
      <Offcanvas show={showMobileFilters} onHide={() => setShowMobileFilters(false)} placement="start">
        <Offcanvas.Header closeButton>
          <Offcanvas.Title className="fs-6 fw-bold">Bộ lọc sản phẩm</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>{filterSidebarContent}</Offcanvas.Body>
      </Offcanvas>

      <StoreFooter />
    </div>
  );
}
