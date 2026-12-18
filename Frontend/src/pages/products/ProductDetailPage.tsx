
import { useEffect, useLayoutEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import MainLayout from "../../layouts/MainLayout";
import ProductCard from "../../components/product/ProductCard";
import {
  getProductByIdentifier,
  getProducts,
} from "../../services/productService";
import type { Product, ProductVariant } from "../../types/product";
import { resolveImageUrl } from "../../utils/imageUrl";
import { useCart } from "../../hooks/useCart";
import { useAuth } from "../../hooks/useAuth";
import { DEMO_CATALOG_MODE, findDemoProduct, demoProducts } from "../../data/demoCatalog";

type DetailTab = "description" | "specifications";

function formatPrice(price: number | string): string {
  const value = Number(price);

  if (!Number.isFinite(value)) return "Liên hệ";

  return value.toLocaleString("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  });
}

function getProductImages(product: Product): string[] {
  const images = [
    ...(product.images ?? []).map((image) => image.url),
    product.image_url ?? "",
  ];

  return [...new Set(images.map((image) => image.trim()).filter(Boolean))];
}

export default function ProductDetailPage() {
  const { identifier } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { addItem } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [selectedImage, setSelectedImage] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<DetailTab>("description");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [addingToCart, setAddingToCart] = useState(false);
  const [usingDemoData, setUsingDemoData] = useState(false);

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [identifier]);

  useEffect(() => {
    let cancelled = false;

    async function loadProduct() {
      if (!identifier?.trim()) {
        setProduct(null);
        setError("Đường dẫn chưa có mã sản phẩm.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setNotice("");
      setProduct(null);
      setRelatedProducts([]);
      setSelectedImage("");
      setSelectedVariantId("");
      setUsingDemoData(false);
      setQuantity(1);
      setActiveTab("description");

      if (DEMO_CATALOG_MODE) {
        const demoProduct = findDemoProduct(identifier);
        if (demoProduct && demoProduct.status === "active") {
          setProduct(demoProduct);
          setUsingDemoData(true);
          setSelectedImage(demoProduct.image_url ?? "");
          const firstAvailable = demoProduct.variants?.find((variant) => variant.status === "active" && Number(variant.stock_quantity) > 0) ?? demoProduct.variants?.[0];
          if (firstAvailable) setSelectedVariantId(String(firstAvailable.id));
          setRelatedProducts(demoProducts.filter((item) => item.status === "active" && item.id !== demoProduct.id && (item.category_id === demoProduct.category_id || item.brand_name === demoProduct.brand_name)).slice(0, 4));
        } else {
          setError("Không tìm thấy sản phẩm trưng bày.");
        }
        setLoading(false);
        return;
      }

      try {
        const detail = await getProductByIdentifier(identifier);

        if (cancelled) return;

        if (detail.status !== "active") {
          setError("Sản phẩm hiện tạm ngừng kinh doanh.");
          setLoading(false);
          return;
        }

        setProduct(detail);
        setSelectedImage(
          detail.images?.[0]?.url || detail.image_url || "",
        );

        const availableVariant =
          detail.variants?.find(
            (variant) =>
              variant.status === "active" &&
              Number(variant.stock_quantity) > 0,
          ) ?? detail.variants?.[0];

        if (availableVariant) {
          setSelectedVariantId(String(availableVariant.id));
        }

        // Nếu không tải được sản phẩm liên quan, vẫn hiển thị chi tiết.
        try {
          const allProducts = await getProducts({ sort: "newest" });

          if (cancelled) return;

          const others = allProducts.filter(
            (item) => item.status === "active" && item.id !== detail.id,
          );

          const sameCategory = others.filter(
            (item) =>
              detail.category_id &&
              item.category_id === detail.category_id,
          );

          const sameBrand = others.filter(
            (item) =>
              detail.brand_id && item.brand_id === detail.brand_id,
          );

          const prioritized = [
            ...sameCategory,
            ...sameBrand.filter(
              (item) =>
                !sameCategory.some((catItem) => catItem.id === item.id),
            ),
            ...others.filter(
              (item) =>
                !sameCategory.some((catItem) => catItem.id === item.id) &&
                !sameBrand.some((brandItem) => brandItem.id === item.id),
            ),
          ];

          setRelatedProducts(prioritized.slice(0, 4));
        } catch (relatedError) {
          console.error(
            "Không tải được sản phẩm liên quan:",
            relatedError,
          );
        }
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Không thể tải thông tin sản phẩm.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProduct();

    return () => {
      cancelled = true;
    };
  }, [identifier]);

  const rawImages = product ? getProductImages(product) : [];
  const rawImagesKey = rawImages.join("|");
  const [filteredImages, setFilteredImages] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    const candidates = rawImagesKey ? rawImagesKey.split("|") : [];
    if (candidates.length <= 1) {
      setFilteredImages(candidates);
      return;
    }

    async function filterSharpImages() {
      const probed = await Promise.all(
        candidates.map(
          (url) =>
            new Promise<{ url: string; width: number; height: number }>((resolve) => {
              const resolved = resolveImageUrl(url);
              if (!resolved) {
                resolve({ url, width: 0, height: 0 });
                return;
              }
              const img = new Image();
              img.onload = () => resolve({ url, width: img.naturalWidth, height: img.naturalHeight });
              img.onerror = () => resolve({ url, width: 0, height: 0 });
              img.src = resolved;
            }),
        ),
      );
      if (cancelled) return;
      const sharp = probed.filter((item) => item.width >= 220 && item.height >= 220).map((item) => item.url);
      if (sharp.length > 0) {
        setFilteredImages(sharp);
        setSelectedImage((current) => (sharp.includes(current) ? current : sharp[0]));
      } else {
        const best = [...probed].sort((a, b) => b.width * b.height - a.width * a.height).map((item) => item.url);
        setFilteredImages(best);
        if (best[0]) setSelectedImage((current) => (best.includes(current) ? current : best[0]));
      }
    }

    void filterSharpImages();
    return () => {
      cancelled = true;
    };
  }, [rawImagesKey]);

  const images = filteredImages.length > 0 ? filteredImages : rawImages;

  const selectedVariant: ProductVariant | undefined =
    product?.variants?.find(
      (variant) => String(variant.id) === selectedVariantId,
    );

  const availableColors = [...new Set((product?.variants ?? []).map((variant) => variant.color?.trim()).filter((color): color is string => Boolean(color)))];
  const versionKey = (variant: ProductVariant) => [variant.ram, variant.storage, variant.size].filter(Boolean).join("|") || variant.variant_name;
  const versionLabel = (variant: ProductVariant) => [variant.ram, variant.storage, variant.size].filter(Boolean).join(" / ") || variant.variant_name;
  const versionGroups = (product?.variants ?? []).reduce<Array<[string, ProductVariant[]]>>((groups, variant) => {
    const key = versionKey(variant);
    const existing = groups.find(([groupKey]) => groupKey === key);
    if (existing) existing[1].push(variant);
    else groups.push([key, [variant]]);
    return groups;
  }, []);
  const selectedVersionKey = selectedVariant ? versionKey(selectedVariant) : "";

  function chooseVersion(key: string) {
    const candidates = product?.variants?.filter((variant) => versionKey(variant) === key) ?? [];
    const matchingColor = candidates.find((variant) => variant.color?.trim() === selectedVariant?.color?.trim());
    const available = candidates.find((variant) => variant.status === "active" && Number(variant.stock_quantity) > 0);
    const next = matchingColor ?? available ?? candidates[0];
    if (next) { setSelectedVariantId(String(next.id)); setQuantity(1); setNotice(""); }
  }

  function chooseColor(color: string) {
    const candidates = product?.variants?.filter((variant) => variant.color?.trim() === color) ?? [];
    const sameVersion = candidates.find((variant) => versionKey(variant) === selectedVersionKey);
    const available = candidates.find((variant) => variant.status === "active" && Number(variant.stock_quantity) > 0);
    const next = sameVersion ?? available ?? candidates[0];
    if (next) { setSelectedVariantId(String(next.id)); setQuantity(1); setNotice(""); }
  }

  function colorValue(color: string): string {
    const normalized = color.toLocaleLowerCase("vi");
    const swatches: Record<string, string> = {
      đen: "#20242b", black: "#20242b", trắng: "#f4f5f7", white: "#f4f5f7",
      xanh: "#3478bd", "xanh dương": "#3478bd", blue: "#3478bd", "xanh lá": "#4a8b61", green: "#4a8b61",
      đỏ: "#c73b4b", red: "#c73b4b", tím: "#8b6db2", purple: "#8b6db2",
      vàng: "#d4aa3d", gold: "#d4aa3d", bạc: "#bec6ce", silver: "#bec6ce",
      hồng: "#d989a6", pink: "#d989a6", xám: "#858b93", gray: "#858b93", grey: "#858b93",
    };
    return swatches[normalized] ?? "#7690aa";
  }

  const currentPrice = selectedVariant?.price ?? product?.price ?? 0;
  const discountPercent = Number(product?.discount_percent);
  const currentSalePrice = Number.isFinite(discountPercent) && discountPercent > 0
    ? Math.round(Number(currentPrice) * (1 - discountPercent / 100))
    : null;

  const currentStock = selectedVariant
    ? Number(selectedVariant.stock_quantity)
    : Number(product?.stock_quantity ?? 0);

  const currentImage = images.includes(selectedImage)
    ? selectedImage
    : images[0] ?? "";

  // Ưu tiên đọc thông số từ specs (JSON object), fallback sang mảng specifications cũ
  const specEntries: Array<{ label: string; value: string }> = product
    ? product.specs && Object.keys(product.specs).length > 0
      ? Object.entries(product.specs)
          .map(([label, value]) => ({ label: label.trim(), value: String(value ?? "").trim() }))
          .filter((item) => item.label && item.value)
      : (product.specifications ?? [])
          .map((spec) => ({ label: spec.spec_name, value: spec.spec_value }))
          .filter((item) => item.label && item.value)
    : [];

  const keySpecs = specEntries.slice(0, 4);
  const warrantyMonths = Number(product?.warranty_months ?? 12);

  async function handleAddToCart(redirectToCart = false) {
    setNotice("");

    if (authLoading) return;
    if (!user || !user.roles.includes("CUSTOMER")) {
      navigate("/login", { state: { from: `${location.pathname}${location.search}`, reason: "cart" } });
      return;
    }

    if (!selectedVariant) {
      setNotice("Vui lòng chọn phiên bản sản phẩm hợp lệ.");
      return;
    }

    if (
      selectedVariant.status !== "active" ||
      currentStock <= 0
    ) {
      setNotice("Phiên bản này hiện đã hết hàng hoặc không khả dụng.");
      return;
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > currentStock
    ) {
      setNotice("Số lượng vượt quá tồn kho.");
      return;
    }

    try {
      setAddingToCart(true);

      await addItem(selectedVariant.id, quantity);

      if (redirectToCart) {
        navigate("/cart");
        return;
      }

      setNotice("Đã thêm sản phẩm vào giỏ hàng.");
    } catch (cause) {
      setNotice(
        cause instanceof Error
          ? cause.message
          : "Không thể thêm sản phẩm vào giỏ hàng.",
      );
    } finally {
      setAddingToCart(false);
    }
  }

  return (
    <MainLayout>
      <main className="bg-body-tertiary min-vh-100">
        <div className="container py-4 py-lg-5">
          {usingDemoData && <div className="alert alert-info small" role="status"><i className="bi bi-info-circle me-2" />Đang xem sản phẩm trưng bày. Màu sắc, phiên bản và tồn kho là dữ liệu mẫu.</div>}
          {loading ? (
            <div className="card border-0 shadow-sm py-5 text-center">
              <div className="card-body">
                <div
                  className="spinner-border text-primary"
                  role="status"
                >
                  <span className="visually-hidden">Đang tải...</span>
                </div>
                <h2 className="h5 fw-bold mt-3">Đang tải sản phẩm</h2>
                <p className="text-secondary mb-0">
                  Vui lòng chờ trong giây lát.
                </p>
              </div>
            </div>
          ) : error || !product ? (
            <div className="card border-0 shadow-sm py-5 text-center">
              <div className="card-body">
                <i className="bi bi-exclamation-circle display-4 text-danger" />
                <h1 className="h4 fw-bold mt-3">
                  Không tìm thấy sản phẩm
                </h1>
                <p className="text-secondary">
                  {error || "Sản phẩm không tồn tại."}
                </p>
                <div className="d-flex justify-content-center flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => navigate(0)}
                  >
                    <i className="bi bi-arrow-clockwise me-2" />
                    Thử lại
                  </button>
                  <Link to="/products" className="btn btn-primary">
                    <i className="bi bi-arrow-left me-2" />
                    Quay lại cửa hàng
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* ĐƯỜNG DẪN */}
              <nav aria-label="breadcrumb" className="mb-4">
                <ol className="breadcrumb small mb-0">
                  <li className="breadcrumb-item">
                    <Link to="/" className="text-decoration-none">
                      Trang chủ
                    </Link>
                  </li>
                  <li className="breadcrumb-item">
                    <Link to="/products" className="text-decoration-none">
                      Sản phẩm
                    </Link>
                  </li>
                  <li
                    className="breadcrumb-item active text-truncate"
                    aria-current="page"
                  >
                    {product.name}
                  </li>
                </ol>
              </nav>

              {/* THÔNG TIN CHÍNH */}
              <section className="card border-0 shadow-sm rounded-4 overflow-hidden mb-5">
                <div className="card-body p-3 p-md-4 p-xl-5">
                  <div className="row g-4 g-xl-5">
                    {/* HÌNH ẢNH */}
                    <div className="col-12 col-lg-6">
                      <div className="product-detail-stage">
                        {currentImage &&
                        resolveImageUrl(currentImage) ? (
                          <img
                            src={resolveImageUrl(currentImage) ?? ""}
                            alt={product.name}
                            className="product-detail-stage-img"
                          />
                        ) : (
                          <div className="text-center text-secondary p-5">
                            <i className="bi bi-image display-1" />
                            <p className="mb-0 mt-3">
                              Chưa có hình ảnh sản phẩm
                            </p>
                          </div>
                        )}

                        <span className="position-absolute bottom-0 end-0 badge rounded-pill bg-dark bg-opacity-75 m-3 px-3 py-2">
                          {images.length > 0
                            ? `${images.indexOf(currentImage) + 1} / ${images.length}`
                            : "IFM SHOP"}
                        </span>
                      </div>

                      {images.length > 1 && (
                        <div className="d-flex flex-wrap gap-2 mt-3">
                          {images.map((image, index) => (
                            <button
                              type="button"
                              key={`${image}-${index}`}
                              className={`product-detail-thumb${image === currentImage ? " is-active" : ""}`}
                              onClick={() => setSelectedImage(image)}
                              aria-label={`Xem ảnh ${index + 1}`}
                              aria-pressed={image === currentImage}
                            >
                              <img
                                src={resolveImageUrl(image) ?? ""}
                                alt={`${product.name} ${index + 1}`}
                                loading="lazy"
                              />
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="row g-2 mt-3">
                        <div className="col-6">
                          <div className="rounded-3 bg-body-tertiary p-3 h-100">
                            <i className="bi bi-shield-check text-primary fs-5" />
                            <div className="small fw-semibold mt-2">
                              Thông tin rõ ràng
                            </div>
                            <div className="small text-secondary">
                              Chi tiết từ hệ thống
                            </div>
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="rounded-3 bg-body-tertiary p-3 h-100">
                            <i className="bi bi-box-seam text-primary fs-5" />
                            <div className="small fw-semibold mt-2">
                              Kiểm tra tồn kho
                            </div>
                            <div className="small text-secondary">
                              Theo phiên bản
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* THÔNG TIN VÀ ĐẶT HÀNG */}
                    <div className="col-12 col-lg-6">
                      <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                        <div className="d-flex align-items-center gap-2">
                          <span
                            className="rounded-3 bg-primary-subtle text-primary d-inline-flex align-items-center justify-content-center"
                            style={{ width: "44px", height: "44px" }}
                          >
                            <i className="bi bi-cpu fs-4" />
                          </span>
                          <div>
                            <div className="small text-secondary">
                              THƯƠNG HIỆU
                            </div>
                            <div className="fw-bold">
                              {product.brand_name || "Đang cập nhật"}
                            </div>
                          </div>
                        </div>

                        <span className="badge bg-body-secondary text-secondary">
                          ID: {product.id}
                        </span>
                      </div>

                      <h1 className="h2 fw-bold mb-3">{product.name}</h1>

                      <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
                        {product.category_name && (
                          <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
                            <i className="bi bi-grid me-1" />
                            {product.category_name}
                          </span>
                        )}

                        <span
                          className={`badge rounded-pill px-3 py-2 ${
                            currentStock > 0 &&
                            selectedVariant?.status === "active"
                              ? "bg-success-subtle text-success"
                              : "bg-danger-subtle text-danger"
                          }`}
                        >
                          <i
                            className={`bi ${
                              currentStock > 0 &&
                              selectedVariant?.status === "active"
                                ? "bi-check-circle"
                                : "bi-x-circle"
                            } me-1`}
                          />
                          {currentStock > 0 &&
                          selectedVariant?.status === "active"
                            ? `Còn hàng (${currentStock})`
                            : "Hết hàng"}
                        </span>
                      </div>

                      {product.description && (
                        <div className="product-detail-description-preview mb-4">
                          <h2 className="h6 fw-bold mb-2">Giới thiệu sản phẩm</h2>
                          <p>{product.description}</p>
                          <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none" onClick={() => { setActiveTab("description"); document.getElementById("product-information")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                            Đọc mô tả đầy đủ <i className="bi bi-arrow-down-short ms-1" />
                          </button>
                        </div>
                      )}

                      {/* GIÁ */}
                      <div className="product-detail-price-box mb-4">
                        <div className="small text-secondary fw-semibold mb-2">
                          GIÁ BÁN
                        </div>
                        <div className="display-6 fw-bold text-primary">{formatPrice(currentSalePrice ?? currentPrice)}</div>
                        {currentSalePrice !== null && <div className="d-flex align-items-center gap-2"><del className="text-secondary">{formatPrice(currentPrice)}</del><span className="badge text-bg-danger">Giảm {discountPercent}%</span></div>}
                        {selectedVariant && (
                          <div className="small text-secondary mt-2">
                            <i className="bi bi-check-circle-fill text-success me-2" />
                            Phiên bản: {selectedVariant.variant_name}
                          </div>
                        )}
                      </div>

                      {/* CHÍNH SÁCH BẢO HÀNH TỪ CSDL */}
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                        <span className="badge rounded-pill text-bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-3 py-2 fw-semibold">
                          <i className="bi bi-shield-check me-1" aria-hidden="true" />
                          {warrantyMonths > 0
                            ? `Bảo hành chính hãng ${warrantyMonths} tháng`
                            : "Bảo hành theo chính sách nhà sản xuất"}
                        </span>
                        {product.category_name && (
                          <Link
                            to={product.category_slug ? `/products?category=${product.category_slug}` : "/products"}
                            className="badge rounded-pill text-bg-secondary bg-opacity-10 text-body border px-3 py-2 text-decoration-none fw-medium"
                          >
                            {product.category_name}
                          </Link>
                        )}
                      </div>

                      {keySpecs.length > 0 && (
                        <section className="product-detail-highlights mb-4" aria-label="Thông số nổi bật">
                          <div className="d-flex align-items-center justify-content-between mb-2">
                            <h2 className="h6 fw-bold mb-0">Thông số nổi bật</h2>
                            <button type="button" className="btn btn-link btn-sm text-decoration-none p-0" onClick={() => { setActiveTab("specifications"); document.getElementById("product-information")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                              Xem tất cả <i className="bi bi-arrow-down-short ms-1" />
                            </button>
                          </div>
                          <div className="product-detail-highlight-grid">
                            {keySpecs.map((spec, index) => (
                              <div className="product-detail-highlight" key={`${spec.label}-${index}`}>
                                <span>{spec.label}</span>
                                <strong>{spec.value}</strong>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      {/* CHỌN DUNG LƯỢNG / PHIÊN BẢN */}
                      {product.variants && product.variants.length > 0 && (
                        <div className="mb-4">
                          <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
                            <h2 className="h6 fw-bold mb-0">Phiên bản</h2>
                            <span className="small text-secondary">
                              {selectedVariant ? `Đang chọn ${versionLabel(selectedVariant)}` : `${versionGroups.length} tùy chọn`}
                            </span>
                          </div>

                          <div className="product-choice-grid">
                            {versionGroups.map(([key, variants]) => {
                              const currentColorVariant = variants.find((variant) => variant.color?.trim() === selectedVariant?.color?.trim());
                              const availableVariant = variants.find((variant) => variant.status === "active" && Number(variant.stock_quantity) > 0);
                              const representative = currentColorVariant ?? availableVariant ?? variants[0];
                              const inStock = currentColorVariant ? currentColorVariant.status === "active" && Number(currentColorVariant.stock_quantity) > 0 : Boolean(availableVariant);
                              const selected = key === selectedVersionKey;
                              return <button type="button" key={key} className={`product-choice-card ${selected ? "is-selected" : ""} ${!inStock ? "is-unavailable" : ""}`} onClick={() => chooseVersion(key)} aria-pressed={selected}>
                                <span className="product-choice-name">{versionLabel(representative)}</span>
                                <span className="product-choice-state">{inStock ? currentColorVariant ? `Còn ${currentColorVariant.stock_quantity}` : "Còn hàng" : "Hết hàng"}</span>
                                {selected && <i className="bi bi-check-lg product-choice-check" />}
                              </button>;
                            })}
                          </div>
                        </div>
                      )}

                      {/* CHỌN MÀU PHÙ HỢP VỚI PHIÊN BẢN */}
                      {availableColors.length > 0 && (
                        <div className="mb-4">
                          <div className="d-flex align-items-center justify-content-between mb-2">
                            <h2 className="h6 fw-bold mb-0">Màu sắc</h2>
                            <span className="small text-secondary">{selectedVariant?.color || "Chọn màu"}</span>
                          </div>
                          <div className="product-color-grid">
                            {availableColors.map((color) => {
                              const colorVariants = product.variants?.filter((variant) => variant.color?.trim() === color) ?? [];
                              const matchingVersion = colorVariants.find((variant) => versionKey(variant) === selectedVersionKey);
                              const availableVariant = colorVariants.find((variant) => variant.status === "active" && Number(variant.stock_quantity) > 0);
                              const representative = matchingVersion ?? availableVariant ?? colorVariants[0];
                              const inStock = matchingVersion ? matchingVersion.status === "active" && Number(matchingVersion.stock_quantity) > 0 : Boolean(availableVariant);
                              const selected = selectedVariant?.color?.trim() === color;
                              return <button type="button" key={color} className={`product-color-card ${selected ? "is-selected" : ""} ${!inStock ? "is-unavailable" : ""}`} onClick={() => chooseColor(color)} aria-pressed={selected}>
                                <span className="product-color-swatch" style={{ backgroundColor: colorValue(color) }} />
                                <span className="product-color-info"><strong>{color}</strong><small>{matchingVersion ? inStock ? formatPrice(matchingVersion.price) : "Hết hàng với phiên bản đã chọn" : inStock ? representative ? formatPrice(representative.price) : "Còn hàng" : "Hết hàng"}</small></span>
                                {selected && <i className="bi bi-check-lg product-choice-check" />}
                              </button>;
                            })}
                          </div>
                        </div>
                      )}

                      {/* THUỘC TÍNH PHIÊN BẢN */}
                      {selectedVariant && (
                        <div className="row row-cols-2 g-2 mb-4">
                          {(
                            [
                              ["RAM", selectedVariant.ram],
                              ["Dung lượng", selectedVariant.storage],
                              ["Kích thước", selectedVariant.size],
                            ] as [string, string | number | undefined][]
                          )
                            .filter((item) => Boolean(item[1]))
                            .map(([label, value]) => (
                              <div className="col" key={label}>
                                <div className="border rounded-3 p-3 bg-white h-100">
                                  <div className="small text-secondary">
                                    {label}
                                  </div>
                                  <div className="fw-semibold mt-1">
                                    {value}
                                  </div>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}

                      <hr className="my-4" />

                      {/* SỐ LƯỢNG */}
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
                        <label
                          htmlFor="product-quantity"
                          className="fw-semibold"
                        >
                          Số lượng
                        </label>

                        <div
                          className="input-group"
                          style={{ maxWidth: "160px" }}
                        >
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() =>
                              setQuantity((value) => Math.max(1, value - 1))
                            }
                            disabled={quantity <= 1}
                            aria-label="Giảm số lượng"
                          >
                            <i className="bi bi-dash" />
                          </button>

                          <input
                            id="product-quantity"
                            type="number"
                            className="form-control text-center"
                            min={1}
                            max={Math.max(1, currentStock)}
                            value={quantity}
                            onChange={(event) => {
                              const rawValue = event.target.value;

                              if (rawValue === "") {
                                setQuantity(1);
                                return;
                              }

                              const value = Number(rawValue);

                              if (
                                Number.isInteger(value) &&
                                value >= 1
                              ) {
                                setQuantity(
                                  Math.min(
                                    value,
                                    Math.max(1, currentStock),
                                  ),
                                );
                              }
                            }}
                          />

                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() =>
                              setQuantity((value) =>
                                Math.min(
                                  Math.max(1, currentStock),
                                  value + 1,
                                ),
                              )
                            }
                            disabled={
                              currentStock <= 0 || quantity >= currentStock
                            }
                            aria-label="Tăng số lượng"
                          >
                            <i className="bi bi-plus" />
                          </button>
                        </div>
                      </div>

                      {/* NÚT MUA HÀNG */}
                      <div className="d-grid gap-2">
                        <button
                          type="button"
                          className="btn btn-primary btn-lg apple-btn-pill"
                          disabled={
                            currentStock <= 0 ||
                            !selectedVariant ||
                            selectedVariant.status !== "active" ||
                            addingToCart
                          }
                          onClick={() => void handleAddToCart(false)}
                        >
                          <i className="bi bi-cart-plus me-2" />
                          {addingToCart
                            ? "Đang xử lý..."
                            : "Thêm vào giỏ hàng"}
                        </button>

                        <button
                          type="button"
                          className="btn btn-outline-primary btn-lg apple-btn-pill"
                          disabled={
                            currentStock <= 0 ||
                            !selectedVariant ||
                            selectedVariant.status !== "active" ||
                            addingToCart
                          }
                          onClick={() => void handleAddToCart(true)}
                        >
                          Mua ngay
                          <i className="bi bi-arrow-right ms-2" />
                        </button>
                      </div>

                      {notice && (
                        <div
                          className="alert alert-info mt-3 mb-0"
                          role="status"
                        >
                          <i className="bi bi-info-circle me-2" />
                          {notice}
                        </div>
                      )}

                      <div className="border-top mt-4 pt-3">
                        <div className="d-flex align-items-start gap-3 mb-3">
                          <i className="bi bi-shield-check fs-5 text-primary" />
                          <div>
                            <div className="fw-semibold">
                              Thông tin sản phẩm
                            </div>
                            <div className="small text-secondary">
                              Thông tin được hiển thị từ hệ thống.
                            </div>
                          </div>
                        </div>
                        <div className="d-flex align-items-start gap-3">
                          <i className="bi bi-truck fs-5 text-primary" />
                          <div>
                            <div className="fw-semibold">
                              Hỗ trợ vận chuyển
                            </div>
                            <div className="small text-secondary">
                              Phương thức giao hàng được hiển thị tại bước
                              thanh toán.
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* MÔ TẢ VÀ THÔNG SỐ */}
              <section id="product-information" className="card border-0 shadow-sm rounded-4 overflow-hidden mb-5">
                <div className="card-body p-0">
                  <div className="p-4 p-lg-5 border-bottom">
                    <div className="small text-primary fw-semibold">
                      PRODUCT INFORMATION
                    </div>
                    <h2 className="h3 fw-bold mt-2 mb-2">
                      Thông tin sản phẩm
                    </h2>
                    <p className="text-secondary mb-0">
                      Tìm hiểu mô tả và thông số kỹ thuật chi tiết.
                    </p>
                  </div>

                  <ul className="nav nav-tabs px-3 px-lg-4 pt-2">
                    <li className="nav-item">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "description"}
                        className={`nav-link ${
                          activeTab === "description" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("description")}
                      >
                        <i className="bi bi-card-text me-2" />
                        Mô tả sản phẩm
                      </button>
                    </li>
                    <li className="nav-item">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "specifications"}
                        className={`nav-link ${
                          activeTab === "specifications" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("specifications")}
                      >
                        <i className="bi bi-list-check me-2" />
                        Thông số kỹ thuật
                      </button>
                    </li>
                  </ul>

                  <div className="p-3 p-lg-4">
                    {activeTab === "description" ? (
                      <div>
                        <h3 className="h5 fw-bold mb-3">
                          Mô tả chi tiết
                        </h3>
                        <div
                          className="text-body-secondary"
                          style={{ whiteSpace: "pre-line" }}
                        >
                          {product.description ||
                            "Thông tin mô tả sản phẩm đang được cập nhật."}
                        </div>
                      </div>
                    ) : specEntries.length > 0 ? (
                      <div className="table-responsive">
                        <table className="table table-striped table-hover align-middle mb-0">
                          <thead>
                            <tr>
                              <th scope="col" style={{ width: "40%" }}>
                                Thông số
                              </th>
                              <th scope="col">Chi tiết</th>
                            </tr>
                          </thead>
                          <tbody>
                            {specEntries.map((spec, index) => (
                              <tr key={`${spec.label}-${index}`}>
                                <th scope="row">
                                  <span className="text-secondary me-2">
                                    {String(index + 1).padStart(2, "0")}
                                  </span>
                                  {spec.label}
                                </th>
                                <td>{spec.value}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-center py-4">
                        <i className="bi bi-clipboard-x display-5 text-secondary" />
                        <p className="text-secondary mt-3 mb-0">
                          Chưa có thông số kỹ thuật được nhập vào hệ thống.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* SẢN PHẨM LIÊN QUAN */}
              {relatedProducts.length > 0 && (
                <section className="mb-4">
                  <div className="d-flex flex-column flex-sm-row align-items-sm-end justify-content-between gap-3 mb-4">
                    <div>
                      <div className="small text-primary fw-semibold">
                        DISCOVER MORE
                      </div>
                      <h2 className="h3 fw-bold mt-2 mb-2">
                        Sản phẩm liên quan
                      </h2>
                      <p className="text-secondary mb-0">
                        Khám phá thêm những sản phẩm dành cho bạn.
                      </p>
                    </div>

                    <Link
                      to="/products"
                      className="btn btn-outline-primary"
                    >
                      Xem tất cả
                      <i className="bi bi-arrow-up-right ms-2" />
                    </Link>
                  </div>

                  <div className="row row-cols-2 row-cols-md-3 row-cols-xl-4 g-3 g-xl-4">
                    {relatedProducts.map((item) => (
                      <div className="col d-flex" key={item.id}>
                        <div className="w-100">
                          <ProductCard product={item} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </MainLayout>
  );
}
