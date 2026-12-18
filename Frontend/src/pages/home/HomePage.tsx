import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, TouchEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Badge, Button, Col, Container, Form, Row } from "react-bootstrap";

import StoreHeader from "../../layouts/StoreHeader";
import StoreFooter from "../../layouts/StoreFooter";
import ProductCard from "../../components/product/ProductCard";
import ProductShelf from "../../components/product/ProductShelf";
import BrandGrid from "../../components/brand/BrandGrid";
import BrandLogos from "../../components/BrandLogos";
import "../../components/HomeDiscovery.css";

import { getProducts } from "../../services/productService";
import { getBrands } from "../../services/brandService";

import type { Product, ProductSort } from "../../types/product";
import type { Brand } from "../../types/brand";
import { DEMO_CATALOG_MODE, demoBrands, demoProducts } from "../../data/demoCatalog";
import {
  matchesPhonePrice,
  matchesPhoneSegment,
  matchesPhoneStorage,
  PHONE_PRICE_RANGES,
  PHONE_SEGMENTS,
  PHONE_STORAGE_OPTIONS,
} from "../../utils/phoneCatalog";

type HomeProduct = Product & {
  sale_price?: number | string | null;
  is_featured?: boolean;
  is_new?: boolean;
  created_at?: string;
  createdAt?: string;
};

const SHOWCASE_CATEGORIES = [
  { slug: "dien-thoai", name: "Điện thoại", desc: "iPhone, Samsung, Xiaomi...", icon: "bi-phone" },
  { slug: "laptop", name: "Laptop", desc: "MacBook, Gaming, Ultrabook", icon: "bi-laptop" },
  { slug: "tivi", name: "Tivi", desc: "QLED, OLED, 4K Smart TV", icon: "bi-tv" },
  { slug: "phu-kien", name: "Phụ kiện", desc: "Sạc nhanh GaN, AirPods...", icon: "bi-headphones" },
] as const;

const SHOWCASE_IMAGES = [
  { src: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1000&q=85", alt: "Điện thoại thông minh trên nền tối", label: "CÔNG NGHỆ", title: "Chạm đến tương lai", tone: "#101827" },
  { src: "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=1000&q=85", alt: "Cận cảnh thiết kế điện thoại", label: "THIẾT KẾ", title: "Đẹp trong từng chi tiết", tone: "#172638" },
  { src: "https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=1000&q=85", alt: "Điện thoại thông minh với thiết kế hiện đại", label: "PHONG CÁCH", title: "Cá tính của riêng bạn", tone: "#253044" },
  { src: "https://images.unsplash.com/photo-1512499617640-c74ae3a79d37?auto=format&fit=crop&w=1000&q=85", alt: "Thiết bị di động hiện đại", label: "TRẢI NGHIỆM", title: "Mở ra nhiều khả năng", tone: "#183442" },
  { src: "https://images.unsplash.com/photo-1605236453806-6ff36851218e?auto=format&fit=crop&w=1000&q=85", alt: "Bộ sưu tập điện thoại thông minh", label: "IFM SHOP", title: "Công nghệ theo cách bạn", tone: "#332b27" },
  { src: "https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?auto=format&fit=crop&w=1000&q=85", alt: "Điện thoại thông minh thế hệ mới", label: "KHÁM PHÁ", title: "Chọn điều truyền cảm hứng", tone: "#252b3d" },
];

function discountPercentOf(product: HomeProduct): number {
  const price = Number(product.price);
  const salePrice = Number(product.sale_price);
  if (Number.isFinite(price) && price > 0 && Number.isFinite(salePrice) && salePrice > 0 && salePrice < price) {
    return Math.round((1 - salePrice / price) * 100);
  }
  const percent = Number(product.discount_percent);
  return Number.isFinite(percent) && percent > 0 ? Math.round(percent) : 0;
}

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hash } = useLocation();
  const keywordFromUrl = searchParams.get("q") ?? "";

  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [brandId, setBrandId] = useState("");
  const [sort, setSort] = useState<ProductSort>("newest");
  const [phoneSegment, setPhoneSegment] = useState("all");
  const [priceRange, setPriceRange] = useState("");
  const [storage, setStorage] = useState("");

  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [showcaseIndex, setShowcaseIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const brandLookupKey = brands.map((item) => `${item.id}:${item.name}`).join("|");

  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [hash]);

  // Cuộn tới mục được trỏ bằng #hash (ví dụ: /#home-sale) sau khi dữ liệu tải xong.
  useEffect(() => {
    if (!hash || loading) return;
    const timer = window.setTimeout(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [hash, loading]);

  useEffect(() => {
    if (DEMO_CATALOG_MODE) {
      setBrands(demoBrands);
      setFilterError("");
      return;
    }
    let cancelled = false;

    async function loadFilters() {
      try {
        const brandData = await getBrands();
        if (!cancelled) {
          setBrands(brandData);
          setFilterError("");
        }
      } catch (brandError) {
        if (!cancelled) {
          setBrands([]);
          setFilterError("Chưa tải được thương hiệu.");
          console.error("Lỗi tải thương hiệu:", brandError);
        }
      }
    }

    void loadFilters();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      setLoading(true);
      setCatalogError("");

      if (DEMO_CATALOG_MODE) {
        const brandName = brandId ? brands.find((item) => String(item.id) === brandId)?.name : "";
        const query = keywordFromUrl.trim().toLocaleLowerCase("vi");
        const filtered = demoProducts.filter((product) => {
          if (product.status !== "active") return false;
          const text = `${product.name} ${product.brand_name} ${product.category_name} ${product.description}`.toLocaleLowerCase("vi");
          return (!query || text.includes(query)) &&
            (!brandName || product.brand_name?.toLocaleLowerCase("vi") === brandName.toLocaleLowerCase("vi"));
        });
        setProducts([...filtered].sort((a, b) => sort === "price_asc" ? Number(a.price) - Number(b.price) : sort === "price_desc" ? Number(b.price) - Number(a.price) : Number(b.id) - Number(a.id)));
        setLoading(false);
        return;
      }

      try {
        const result = await getProducts({
          q: keywordFromUrl.trim() || undefined,
          brandId: Number(brandId) > 0 ? Number(brandId) : undefined,
          sort,
        });

        if (!cancelled) {
          if (result.length) {
            const brandName = brandId ? brands.find((item) => String(item.id) === brandId)?.name : "";
            setProducts(result.filter((product) =>
              product.status === "active" &&
              (!brandName || product.brand_name?.toLocaleLowerCase("vi") === brandName.toLocaleLowerCase("vi"))
            ));
          } else {
            setProducts([]);
          }
        }
      } catch (error) {
        console.error("Lỗi tải sản phẩm:", error);

        if (!cancelled) {
          setProducts([]);
          setCatalogError(error instanceof Error ? error.message : "Không tải được sản phẩm từ API.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProducts();

    return () => {
      cancelled = true;
    };
  }, [keywordFromUrl, brandId, sort, reloadCount, brandLookupKey]);

  const homeProducts = useMemo(() => (products as HomeProduct[]).filter((product) =>
    matchesPhoneSegment(product, phoneSegment) &&
    matchesPhonePrice(product, priceRange) &&
    matchesPhoneStorage(product, storage)
  ), [products, phoneSegment, priceRange, storage]);

  const saleProducts = useMemo(
    () =>
      (products as HomeProduct[])
        .filter((product) => discountPercentOf(product) > 0)
        .sort((a, b) => discountPercentOf(b) - discountPercentOf(a))
        .slice(0, 12),
    [products]
  );

  const maxDiscount = useMemo(
    () => saleProducts.reduce((max, product) => Math.max(max, discountPercentOf(product)), 0),
    [saleProducts]
  );

  const newestProducts = useMemo(() => {
    const all = products as HomeProduct[];
    const taggedNew = all.filter((product) => product.is_new === true || Number(product.is_new) === 1);
    const source = taggedNew.length > 0 ? taggedNew : homeProducts;
    return [...source]
      .sort((a, b) => {
        const dateA = new Date(a.created_at ?? a.createdAt ?? 0).getTime();
        const dateB = new Date(b.created_at ?? b.createdAt ?? 0).getTime();

        if (dateA && dateB && dateA !== dateB) {
          return dateB - dateA;
        }

        return Number(b.id) - Number(a.id);
      })
      .slice(0, 12);
  }, [products, homeProducts]);

  const bestSellers = useMemo(() => {
    const sortByNewest = (a: HomeProduct, b: HomeProduct) => {
      const dateA = new Date(a.created_at ?? a.createdAt ?? 0).getTime();
      const dateB = new Date(b.created_at ?? b.createdAt ?? 0).getTime();
      if (dateA && dateB && dateA !== dateB) return dateB - dateA;
      return Number(b.id) - Number(a.id);
    };
    const all = products as HomeProduct[];
    const featured = all
      .filter((product) => product.is_featured === true || Number(product.is_featured) === 1)
      .sort((a, b) => Number(a.featured_sort_order ?? 0) - Number(b.featured_sort_order ?? 0));
    const source = featured.length > 0 ? featured : [...all].sort(sortByNewest);
    return source.slice(0, 12);
  }, [products]);

  const activeBrands = useMemo(() => {
    const brandsWithProducts = brands.filter(
      (brand) =>
        brand.slug !== "chua-xac-dinh" &&
        products.some((product) => product.brand_id === brand.id && product.status === "active")
    );
    return brandsWithProducts.slice(0, 12);
  }, [brands, products]);

  const activeFilterCount =
    Number(Boolean(brandId)) +
    Number(phoneSegment !== "all") +
    Number(Boolean(priceRange)) +
    Number(Boolean(storage)) +
    Number(sort !== "newest");

  function scrollToProducts() {
    document.getElementById("home-products")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function handleHeaderSearch(value: string) {
    const normalized = value.trim();

    setBrandId("");
    setSearchParams(normalized ? { q: normalized } : {});

    window.setTimeout(scrollToProducts, 50);
  }

  function chooseBrand(id: number) {
    setBrandId((current) => (current === String(id) ? "" : String(id)));
  }

  function handleShowcaseTouchStart(event: TouchEvent<HTMLDivElement>) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }

  function handleShowcaseTouchEnd(event: TouchEvent<HTMLDivElement>) {
    if (touchStartX.current === null) return;
    const endX = event.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 32) return;
    setShowcaseIndex((current) =>
      delta < 0
        ? (current + 1) % SHOWCASE_IMAGES.length
        : (current - 1 + SHOWCASE_IMAGES.length) % SHOWCASE_IMAGES.length
    );
  }

  function clearFilters() {
    setBrandId("");
    setSort("newest");
    setPhoneSegment("all");
    setPriceRange("");
    setStorage("");
    setSearchParams({});
  }

  function renderProductGrid(items: Product[], prefix: string) {
    return (
      <div className="row row-cols-2 row-cols-md-3 row-cols-xl-4 g-3 g-xl-4 align-items-stretch">
        {items.map((product) => (
          <div className="col d-flex" key={`${prefix}-${product.id}`}>
            <div className="w-100 h-100">
              <ProductCard product={product} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-body min-vh-100">
      <StoreHeader onSearch={handleHeaderSearch} />

      <main>
        {/* IMAGE SHOWCASE BANNER */}
        <section className="container px-3 px-lg-4 pt-3 pt-lg-4 pb-2 phone-home-hero-wrap">
          <div className="ifm-showcase" aria-label="Bộ sưu tập hình ảnh IFM Shop">
            <div className="ifm-showcase-heading">
              <span className="ifm-showcase-kicker">IFM SHOP · ĐIỆN THOẠI CHÍNH HÃNG</span>
              <h1>Chiếc điện thoại tiếp theo của bạn.</h1>
              <p>Khám phá iPhone và Android chính hãng, chọn cấu hình hợp nhu cầu.</p>
              <div className="d-flex flex-wrap justify-content-center gap-2 mt-3">
                <Button
                  type="button"
                  variant="primary"
                  className="apple-btn-pill px-4 py-2 fw-semibold"
                  onClick={scrollToProducts}
                >
                  Khám phá ngay
                  <i className="bi bi-arrow-down-right ms-2" aria-hidden="true" />
                </Button>
                <Link
                  to="/products"
                  className="btn btn-outline-light apple-btn-pill px-4 py-2 fw-semibold"
                >
                  Xem tất cả điện thoại
                </Link>
              </div>
            </div>
            <div
              className="ifm-showcase-gallery"
              onTouchStart={handleShowcaseTouchStart}
              onTouchEnd={handleShowcaseTouchEnd}
            >
              {SHOWCASE_IMAGES.map((image, index) => (
                <article
                  className={`ifm-showcase-panel ${showcaseIndex === index ? "is-active" : ""}`}
                  key={image.src}
                  style={{ "--panel-tone": image.tone } as CSSProperties}
                  onMouseEnter={() => setShowcaseIndex(index)}
                  onFocus={() => setShowcaseIndex(index)}
                  onClick={() => setShowcaseIndex(index)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setShowcaseIndex(index);
                    } else if (event.key === "ArrowRight") {
                      event.preventDefault();
                      setShowcaseIndex((index + 1) % SHOWCASE_IMAGES.length);
                    } else if (event.key === "ArrowLeft") {
                      event.preventDefault();
                      setShowcaseIndex((index - 1 + SHOWCASE_IMAGES.length) % SHOWCASE_IMAGES.length);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${image.label}: ${image.title}`}
                  aria-pressed={showcaseIndex === index}
                >
                  <img src={image.src} alt={image.alt} loading={index < 2 ? "eager" : "lazy"} />
                  <div className="ifm-showcase-shade" />
                  <div className="ifm-showcase-copy">
                    <span>{image.label}</span>
                    <h2>{image.title}</h2>
                  </div>
                  <span className="ifm-showcase-number">0{index + 1}</span>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* DANH MỤC NGÀNH HÀNG & LOGO THƯƠNG HIỆU (ĐA NGÀNH HÀNG) */}
        <section className="ifm-discovery-section" aria-label="Danh mục sản phẩm và thương hiệu">
          <Container className="px-3 px-lg-4">
            <div className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
              <div>
                <div className="ifm-discovery-eyebrow">Khám phá theo ngành hàng</div>
                <h2 className="ifm-discovery-heading">Chọn danh mục bạn quan tâm</h2>
              </div>
              <Link to="/products" className="small fw-semibold text-decoration-none">
                Xem tất cả sản phẩm <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
              </Link>
            </div>

            <Row xs={2} md={4} className="g-3 mb-4">
              {SHOWCASE_CATEGORIES.map((cat) => (
                <Col key={cat.slug}>
                  <Link to={`/products?category=${cat.slug}`} className="ifm-cat-card h-100">
                    <span className="ifm-cat-icon" aria-hidden="true">
                      <i className={`bi ${cat.icon}`} />
                    </span>
                    <div>
                      <div className="ifm-cat-name">{cat.name}</div>
                      <div className="ifm-cat-sub mt-1">{cat.desc}</div>
                    </div>
                  </Link>
                </Col>
              ))}
            </Row>

            <div className="mb-2">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="ifm-discovery-eyebrow">Thương hiệu chính hãng</span>
                <span className="small text-secondary d-none d-sm-inline">Chọn hãng để lọc nhanh</span>
              </div>
              <BrandLogos />
            </div>
          </Container>
        </section>

        {/* BENEFITS BAR */}
        <section className="py-2 phone-benefits-wrap" aria-label="Cam kết dịch vụ">
          <Container className="px-3 px-lg-4">
            <div className="apple-benefits-bar">
              <Row className="g-0 align-items-stretch">
                {[
                  {
                    icon: "bi-shield-check",
                    title: "Điện thoại chính hãng",
                    description: "Thông tin và nguồn gốc rõ ràng",
                  },
                  {
                    icon: "bi-phone-flip",
                    title: "Đa dạng thương hiệu",
                    description: "iPhone và Android nhiều phân khúc",
                  },
                  {
                    icon: "bi-box-seam",
                    title: "Tình trạng rõ ràng",
                    description: "Cập nhật giá và tồn kho",
                  },
                  {
                    icon: "bi-headset",
                    title: "Hỗ trợ chọn máy",
                    description: "Tư vấn theo nhu cầu sử dụng",
                  },
                ].map((item, index, list) => (
                  <Col
                    xs={6}
                    lg={3}
                    className={`phone-benefit-item${index < list.length - 1 ? " border-end" : ""}`}
                    key={item.title}
                  >
                    <div className="d-flex align-items-center gap-3 px-3 py-3 h-100">
                      <i className={`bi ${item.icon} phone-benefit-icon`} aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="small fw-bold text-light">{item.title}</div>
                        <p className="small text-secondary mb-0 text-truncate">{item.description}</p>
                      </div>
                    </div>
                  </Col>
                ))}
              </Row>
            </div>
          </Container>
        </section>

        {/* GIẢM GIÁ & BÁN CHẠY */}
        {!keywordFromUrl && (
          <>
            <ProductShelf
              id="home-sale"
              variant="sale"
              eyebrow="Ưu đãi nóng"
              title="Sản phẩm đang giảm giá"
              description="Giá tốt cho những mẫu điện thoại chính hãng được chọn."
              icon="bi-fire"
              products={saleProducts}
              highlight={maxDiscount > 0 ? `Giảm đến ${maxDiscount}%` : undefined}
              ctaLabel="Xem tất cả"
              emptyText={loading ? undefined : "Hiện chưa có chương trình giảm giá nào đang diễn ra. Các ưu đãi mới sẽ xuất hiện tại đây ngay khi được kích hoạt."}
            />
            <ProductShelf
              id="home-best-sellers"
              variant="best"
              eyebrow="Được quan tâm nhất"
              title="Sản phẩm bán chạy"
              description="Những mẫu smartphone nổi bật được IFM Shop chọn lọc."
              icon="bi-graph-up-arrow"
              products={bestSellers}
              ctaLabel="Khám phá thêm"
            />
          </>
        )}

        {/* BRANDS & QUICK FILTERS DOCK */}
        <section id="home-categories" className="py-3">
          <Container className="px-3 px-lg-4">
            <div className="phone-filter-dock">
              <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
                <div>
                  <span className="small fw-bold text-primary text-uppercase">Chọn hãng & lọc nhanh</span>
                  <h2 className="h4 fw-bold mt-1 mb-0">Tìm chiếc điện thoại phù hợp</h2>
                </div>
                {(activeFilterCount > 0 || keywordFromUrl) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline-secondary"
                    className="apple-btn-pill px-3"
                    onClick={clearFilters}
                  >
                    <i className="bi bi-arrow-counterclockwise me-1" />
                    Đặt lại bộ lọc
                  </Button>
                )}
              </div>

              {activeBrands.length > 0 && (
                <div className="mb-3">
                  <div className="small fw-semibold text-secondary mb-2">HÃNG ĐIỆN THOẠI</div>
                  <BrandGrid
                    brands={activeBrands}
                    selectedBrandId={brandId}
                    onSelectBrand={chooseBrand}
                  />
                </div>
              )}

              <div className="d-flex flex-wrap gap-2 mb-3">
                {PHONE_SEGMENTS.map((segment) => (
                  <Button
                    key={segment.id}
                    variant={phoneSegment === segment.id ? "dark" : "outline-secondary"}
                    className="phone-filter-chip"
                    aria-pressed={phoneSegment === segment.id}
                    onClick={() => setPhoneSegment(segment.id)}
                  >
                    <i className={`bi ${segment.icon} me-2`} />
                    {segment.label}
                  </Button>
                ))}
              </div>

              <Row className="g-3">
                <Col xs={12} lg={6}>
                  <div className="phone-filter-subpanel h-100">
                    <div className="small fw-semibold text-secondary mb-2">MỨC GIÁ</div>
                    <div className="d-flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        className="phone-filter-pill"
                        variant={!priceRange ? "primary" : "outline-secondary"}
                        onClick={() => setPriceRange("")}
                      >
                        Tất cả
                      </Button>
                      {PHONE_PRICE_RANGES.map((range) => (
                        <Button
                          size="sm"
                          key={range.id}
                          className="phone-filter-pill"
                          variant={priceRange === range.id ? "primary" : "outline-secondary"}
                          onClick={() => setPriceRange(priceRange === range.id ? "" : range.id)}
                        >
                          {range.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                </Col>
                <Col xs={12} lg={6}>
                  <div className="phone-filter-subpanel h-100">
                    <div className="small fw-semibold text-secondary mb-2">DUNG LƯỢNG</div>
                    <div className="d-flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        className="phone-filter-pill"
                        variant={!storage ? "primary" : "outline-secondary"}
                        onClick={() => setStorage("")}
                      >
                        Tất cả
                      </Button>
                      {PHONE_STORAGE_OPTIONS.map((option) => (
                        <Button
                          size="sm"
                          key={option}
                          className="phone-filter-pill"
                          variant={storage === option ? "primary" : "outline-secondary"}
                          onClick={() => setStorage(storage === option ? "" : option)}
                        >
                          {option}
                        </Button>
                      ))}
                    </div>
                  </div>
                </Col>
              </Row>
            </div>
          </Container>
        </section>

        {/* PHONE PRODUCTS */}
        <section id="home-products" className="container px-3 px-lg-4 py-3 py-lg-4 phone-products-section">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
            <div>
              <span className="small fw-bold text-primary text-uppercase">IFM SHOP · SMARTPHONE</span>
              <h2 className="h2 fw-bold mt-1 mb-1">
                {keywordFromUrl ? `Kết quả cho "${keywordFromUrl}"` : "Điện thoại chính hãng"}
              </h2>
              <p className="text-secondary mb-0">Chọn iPhone hoặc Android theo mức giá và dung lượng mong muốn.</p>
            </div>
            <Link to="/products" className="btn btn-outline-primary apple-btn-pill px-3">
              Xem tất cả điện thoại <i className="bi bi-arrow-right ms-2" />
            </Link>
          </div>

          <Row className="align-items-center g-3 mb-3">
            <Col xs={12} md>
              <div className="d-flex flex-wrap align-items-center gap-2">
                {brandId && (
                  <Badge bg="primary" className="phone-active-filter">
                    {brands.find((brand) => String(brand.id) === brandId)?.name}
                    <button type="button" onClick={() => setBrandId("")} aria-label="Bỏ lọc hãng">
                      <i className="bi bi-x ms-1" />
                    </button>
                  </Badge>
                )}
                {priceRange && (
                  <Badge bg="light" text="dark" className="phone-active-filter">
                    {PHONE_PRICE_RANGES.find((range) => range.id === priceRange)?.label}
                    <button type="button" onClick={() => setPriceRange("")} aria-label="Bỏ lọc mức giá">
                      <i className="bi bi-x ms-1" />
                    </button>
                  </Badge>
                )}
                {storage && (
                  <Badge bg="light" text="dark" className="phone-active-filter">
                    {storage}
                    <button type="button" onClick={() => setStorage("")} aria-label="Bỏ lọc dung lượng">
                      <i className="bi bi-x ms-1" />
                    </button>
                  </Badge>
                )}
                {phoneSegment !== "all" && (
                  <Badge bg="light" text="dark" className="phone-active-filter">
                    {PHONE_SEGMENTS.find((segment) => segment.id === phoneSegment)?.label}
                    <button type="button" onClick={() => setPhoneSegment("all")} aria-label="Bỏ lọc nhu cầu">
                      <i className="bi bi-x ms-1" />
                    </button>
                  </Badge>
                )}
                {!activeFilterCount && !keywordFromUrl && (
                  <span className="small text-secondary">Đang xem các dòng smartphone được cập nhật gần đây.</span>
                )}
              </div>
            </Col>
            <Col xs={12} md="auto">
              <Form.Select
                aria-label="Sắp xếp điện thoại"
                value={sort}
                onChange={(event) => setSort(event.target.value as ProductSort)}
                className="phone-sort-select"
              >
                <option value="newest">Mới nhất</option>
                <option value="price_asc">Giá thấp đến cao</option>
                <option value="price_desc">Giá cao đến thấp</option>
              </Form.Select>
            </Col>
            {(activeFilterCount > 0 || keywordFromUrl) && (
              <Col xs="auto">
                <Button variant="outline-secondary" className="apple-btn-pill" onClick={clearFilters}>
                  <i className="bi bi-arrow-counterclockwise me-2" />Đặt lại
                </Button>
              </Col>
            )}
          </Row>

          {filterError && (
            <div className="alert alert-warning small" role="status">
              <i className="bi bi-exclamation-triangle me-2" />
              {filterError}
            </div>
          )}

          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Đang tải...</span>
              </div>
              <p className="text-secondary mt-3 mb-0">Đang tìm điện thoại...</p>
            </div>
          ) : catalogError ? (
            <div className="alert alert-danger text-center p-4 rounded-4" role="alert">
              <i className="bi bi-cloud-slash fs-2 d-block mb-2" />
              <h3 className="h5">Chưa thể tải điện thoại</h3>
              <p>{catalogError}</p>
              <Button variant="outline-danger" className="apple-btn-pill" onClick={() => setReloadCount((count) => count + 1)}>
                <i className="bi bi-arrow-clockwise me-2" />Thử lại
              </Button>
            </div>
          ) : homeProducts.length === 0 ? (
            <div className="text-center bg-light rounded-4 py-4 px-3">
              <i className="bi bi-phone display-5 text-secondary" />
              <h3 className="h5 fw-bold mt-3">Chưa tìm thấy điện thoại phù hợp</h3>
              <p className="text-secondary">Hãy thử mức giá, dung lượng hoặc hãng khác.</p>
              <Button variant="outline-primary" className="apple-btn-pill" onClick={clearFilters}>
                Xóa bộ lọc
              </Button>
            </div>
          ) : (
            <>
              <div className="small text-secondary mb-3">
                Hiển thị {Math.min(homeProducts.length, 8)} / {homeProducts.length} điện thoại
              </div>
              {renderProductGrid(homeProducts.slice(0, 8), "phone")}
              {homeProducts.length > 8 && (
                <div className="text-center mt-4">
                  <Link to="/products" className="btn btn-outline-primary btn-lg apple-btn-pill px-4">
                    Xem thêm điện thoại <i className="bi bi-arrow-right ms-2" />
                  </Link>
                </div>
              )}
            </>
          )}
        </section>

        {/* NEWEST PRODUCTS CAROUSEL */}
        {newestProducts.length > 0 && (
          <ProductShelf
            id="home-new"
            variant="new"
            eyebrow="Vừa cập nhật"
            title="Điện thoại mới về"
            description="Những mẫu smartphone vừa được cập nhật tại IFM Shop."
            icon="bi-stars"
            products={newestProducts}
            highlight={`${newestProducts.length} mẫu mới`}
            ctaLabel="Xem tất cả"
          />
        )}

        {/* FINAL CTA */}
        <section className="container px-3 px-lg-4 py-3 py-lg-4">
          <div
            className="phone-final-cta p-4 p-md-5 text-light border"
            style={{
              borderRadius: "20px",
              borderColor: "rgba(255, 255, 255, 0.08)",
              background: "linear-gradient(125deg, #1c1f26 0%, #252932 58%, rgba(10, 132, 255, 0.28) 145%)",
            }}
          >
            <div className="row align-items-center g-4">
              <div className="col-12 col-lg">
                <span className="badge rounded-pill bg-primary bg-opacity-25 text-info border border-primary border-opacity-25 mb-3 px-3 py-2">
                  IFM SHOP
                </span>
                <h2 className="h2 fw-bold text-light mb-2">
                  Tìm điện thoại phù hợp với bạn
                </h2>
                <p className="text-secondary mb-0">
                  Chọn smartphone chính hãng theo thương hiệu, ngân sách và cách bạn sử dụng.
                </p>
              </div>
              <div className="col-12 col-lg-auto">
                <Link to="/products" className="btn btn-primary btn-lg apple-btn-pill px-4 fw-semibold">
                  Bắt đầu mua sắm
                  <i className="bi bi-arrow-up-right ms-2" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <StoreFooter />
    </div>
  );
}
