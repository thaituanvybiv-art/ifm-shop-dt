import { useMemo, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Badge from "react-bootstrap/Badge";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import { useAuth } from "../../hooks/useAuth";
import { useCart } from "../../hooks/useCart";
import { useCompare } from "../../hooks/useCompare";
import type { Product, ProductVariant } from "../../types/product";
import { resolveImageUrl } from "../../utils/imageUrl";
import "./ProductCard.css";

interface ProductCardProps {
  product: Product;
  viewMode?: "grid" | "list";
}

interface StorageChoice {
  key: string;
  label: string;
  variant: ProductVariant;
  available: boolean;
}

function formatPrice(price: number | string): string {
  const value = Number(price);
  if (!Number.isFinite(value)) return "Liên hệ";
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
}

function isAvailable(variant: ProductVariant): boolean {
  return variant.status === "active" && Number(variant.stock_quantity) > 0;
}

function inspectImage(url: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const probe = new Image();
    probe.onload = () => resolve({ width: probe.naturalWidth, height: probe.naturalHeight });
    probe.onerror = () => resolve(null);
    probe.src = url;
  });
}

export default function ProductCard({ product, viewMode = "grid" }: ProductCardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { addItem } = useCart();
  const { toggleProduct, hasProduct } = useCompare();
  const [favorite, setFavorite] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [actionNotice, setActionNotice] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [selectedStorage, setSelectedStorage] = useState("");
  const qualityScanStarted = useRef(false);
  const imageCandidates = useMemo(() => {
    const urls = [product.image_url, ...(product.images ?? []).map((image) => image.url)]
      .map(resolveImageUrl)
      .filter((url): url is string => Boolean(url));
    return [...new Set(urls)];
  }, [product.image_url, product.images]);
  const [imageUrl, setImageUrl] = useState<string | null>(imageCandidates[0] ?? null);
  const [lowResolutionSize, setLowResolutionSize] = useState<{ width: number; height: number } | null>(null);

  async function findSharperImage(event: SyntheticEvent<HTMLImageElement>) {
    const image = event.currentTarget;
    if (qualityScanStarted.current || image.naturalWidth >= 240) return;
    qualityScanStarted.current = true;

    let sharpest = {
      url: image.currentSrc || image.src,
      width: image.naturalWidth,
      height: image.naturalHeight,
    };

    for (const candidate of imageCandidates) {
      if (candidate === sharpest.url || candidate === image.src || candidate === image.currentSrc) continue;
      const dimensions = await inspectImage(candidate);
      if (dimensions && dimensions.width > sharpest.width) {
        sharpest = { url: candidate, ...dimensions };
      }
      if (sharpest.width >= 240) break;
    }

    setImageUrl(sharpest.url);
    setLowResolutionSize(sharpest.width < 120 ? sharpest : null);
  }

  function tryNextImage() {
    const failedIndex = imageCandidates.indexOf(imageUrl ?? "");
    const nextImage = imageCandidates.slice(failedIndex + 1).find(Boolean);
    if (nextImage) {
      setImageUrl(nextImage);
      return;
    }
    setImageFailed(true);
  }

  const storageChoices = useMemo<StorageChoice[]>(() => {
    const groups = new Map<string, ProductVariant[]>();
    for (const variant of product.variants ?? []) {
      const label = variant.storage?.trim();
      if (!label || variant.status === "inactive") continue;
      const key = label.toLocaleLowerCase("vi");
      groups.set(key, [...(groups.get(key) ?? []), variant]);
    }

    return [...groups.entries()].map(([key, variants]) => {
      const availableVariants = variants.filter(isAvailable);
      const candidates = availableVariants.length ? availableVariants : variants;
      const representative = candidates.reduce((lowest, variant) =>
        Number(variant.price) < Number(lowest.price) ? variant : lowest,
      );
      return {
        key,
        label: variants[0].storage!.trim(),
        variant: representative,
        available: availableVariants.length > 0,
      };
    });
  }, [product.variants]);

  const defaultStorageChoice = useMemo(() => {
    const availableChoices = storageChoices.filter((choice) => choice.available);
    if (!availableChoices.length) return storageChoices[0];
    return availableChoices.reduce((lowest, choice) =>
      Number(choice.variant.price) < Number(lowest.variant.price) ? choice : lowest,
    );
  }, [storageChoices]);

  const selectedChoice = storageChoices.find(
    (choice) => choice.key === selectedStorage && choice.available,
  ) ?? defaultStorageChoice;
  const selectedVariant = selectedChoice?.variant;
  const basePrice = Number(selectedVariant?.price ?? product.price);
  const discountPercent = Number(product.discount_percent);
  const listedSalePrice = Number((product as Product & { sale_price?: number | string | null }).sale_price);
  const salePrice = selectedVariant
    ? Number.isFinite(discountPercent) && discountPercent > 0
      ? Math.round(basePrice * (1 - discountPercent / 100))
      : Number.NaN
    : listedSalePrice;
  const hasSale = Number.isFinite(salePrice) && salePrice > 0 && salePrice < basePrice;
  const discount = hasSale ? Math.round((1 - salePrice / basePrice) * 100) : 0;
  const stockQuantity = Number(selectedVariant?.stock_quantity ?? product.stock_quantity);
  const isInStock = selectedVariant ? isAvailable(selectedVariant) : stockQuantity > 0;
  const details = [selectedVariant?.ram, selectedVariant?.size]
    .filter(Boolean)
    .map(String);
  if (!storageChoices.length && selectedVariant?.storage) details.push(String(selectedVariant.storage));
  if (!details.length) {
    const matches = product.name.match(/\b\d+\s?(?:GB|TB|inch|inches|MP|Hz)\b/gi) ?? [];
    details.push(...matches.slice(0, 3));
  }
  const productPath = `/products/${encodeURIComponent(product.slug || String(product.id))}`;
  const compared = hasProduct(product.id);

  async function handleAddToCart() {
    setActionNotice("");
    if (authLoading) return;
    if (!user || !user.roles.includes("CUSTOMER")) {
      navigate("/login", { state: { from: `${location.pathname}${location.search}`, reason: "cart" } });
      return;
    }
    if (!selectedVariant) {
      setActionNotice("Vui lòng chọn phiên bản trên trang chi tiết.");
      navigate(productPath);
      return;
    }
    if (!isAvailable(selectedVariant)) {
      setActionNotice("Phiên bản này hiện đã hết hàng.");
      return;
    }
    try {
      setAddingToCart(true);
      await addItem(selectedVariant.id, 1);
      setActionNotice("Đã thêm vào giỏ hàng.");
    } catch (cause) {
      setActionNotice(cause instanceof Error ? cause.message : "Không thể thêm vào giỏ hàng.");
    } finally {
      setAddingToCart(false);
    }
  }

  function handleCompare() {
    setActionNotice("");
    const compareProduct = selectedVariant
      ? { ...product, price: selectedVariant.price, stock_quantity: selectedVariant.stock_quantity, variants: [selectedVariant] }
      : product;
    const added = toggleProduct(compareProduct);
    if (!added && !compared) setActionNotice("Bạn có thể so sánh tối đa 4 sản phẩm.");
  }

  return (
    <Card as="article" className={`product-card h-100 ${viewMode === "list" ? "product-card-list" : ""}`}>
      <div className="product-card-media">
        <div className="product-card-image-frame">
          <Link to={productPath} className="product-card-image-link" aria-label={`Xem ${product.name}`}>
            {imageUrl && !imageFailed ? (
              <img
                src={imageUrl}
                alt={product.name}
                loading="lazy"
                className={lowResolutionSize ? "is-low-resolution" : undefined}
                style={lowResolutionSize ? { width: lowResolutionSize.width, height: lowResolutionSize.height } : undefined}
                onLoad={(event) => void findSharperImage(event)}
                onError={tryNextImage}
              />
            ) : (
              <span className="product-card-image-empty" aria-hidden="true">
                <i className="bi bi-phone" />
                <span>IFM SHOP</span>
              </span>
            )}
          </Link>
          {hasSale && <Badge bg="danger" className="product-card-sale">Giảm {discount}%</Badge>}
          <Badge bg={isInStock ? "success" : "secondary"} className="product-card-stock">
            {isInStock ? "Còn hàng" : "Tạm hết"}
          </Badge>
          <div className="product-card-quick-actions">
            <Button
              type="button"
              variant="light"
              className={`product-card-icon-action product-card-favorite ${favorite ? "is-favorite" : ""}`}
              aria-label={favorite ? "Bỏ yêu thích" : "Thêm vào yêu thích"}
              aria-pressed={favorite}
              onClick={() => setFavorite((value) => !value)}
            >
              <i className={`bi ${favorite ? "bi-heart-fill" : "bi-heart"}`} aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="light"
              className={`product-card-icon-action product-card-compare ${compared ? "is-selected" : ""}`}
              aria-label={compared ? "Bỏ sản phẩm khỏi danh sách so sánh" : "Thêm sản phẩm vào danh sách so sánh"}
              title={compared ? "Bỏ khỏi so sánh" : "So sánh sản phẩm"}
              aria-pressed={compared}
              onClick={handleCompare}
            >
              <i className={`bi ${compared ? "bi-check2" : "bi-arrow-left-right"}`} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      <Card.Body className="product-card-body">
        <div className="product-card-brand">{product.brand_name || "IFM SHOP"}</div>
        <Card.Title as="h3" className="product-card-title mb-0">
          <Link to={productPath}>{product.name}</Link>
        </Card.Title>

        <div className="product-card-rating" aria-label="Sản phẩm chưa có đánh giá">
          <span aria-hidden="true">☆☆☆☆☆</span><small>Chưa có đánh giá</small>
        </div>

        {storageChoices.length > 0 && (
          <div className="product-card-variant-picker" aria-label={`Chọn dung lượng cho ${product.name}`}>
            <span className="product-card-variant-label">Dung lượng</span>
            <div className="product-card-variants" role="group" aria-label="Các phiên bản dung lượng">
              {storageChoices.map((choice) => (
                <Button
                  key={choice.key}
                  type="button"
                  variant={selectedChoice?.key === choice.key ? "primary" : "outline-secondary"}
                  className="product-card-variant"
                  disabled={!choice.available}
                  aria-pressed={selectedChoice?.key === choice.key}
                  onClick={() => setSelectedStorage(choice.key)}
                >
                  {choice.label}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="product-card-specs" aria-label="Thông tin cấu hình">
          {details.length
            ? details.slice(0, 3).map((detail) => <span key={detail}>{detail}</span>)
            : <span>{product.category_name || "Thiết bị công nghệ"}</span>}
        </div>

        <div className="product-card-bottom-row">
          <div className="min-w-0">
            <div className="product-card-price-row" aria-live="polite" aria-atomic="true">
              <strong className={hasSale ? "sale-price" : ""}>{formatPrice(hasSale ? salePrice : basePrice)}</strong>
              {hasSale && <del>{formatPrice(basePrice)}</del>}
            </div>
            <small className="product-card-installment">Trả góp 0% · {isInStock ? `${stockQuantity} sẵn hàng` : "Tạm hết hàng"}</small>
          </div>
          <Button
            type="button"
            variant="primary"
            className="product-card-cart-icon"
            aria-label={`Thêm ${product.name} vào giỏ hàng`}
            title="Thêm vào giỏ"
            disabled={!isInStock || addingToCart || authLoading}
            onClick={() => void handleAddToCart()}
          >
            <i className={`bi ${addingToCart ? "bi-hourglass-split" : "bi-cart-plus"}`} aria-hidden="true" />
          </Button>
        </div>

        {actionNotice && <div className="product-card-notice" role="status" aria-live="polite">{actionNotice}</div>}

        <div className="product-card-footer">
          <span className="product-card-delivery"><i className="bi bi-truck" aria-hidden="true" /> Giao hàng tận nơi</span>
          <Link to={productPath} className="btn btn-outline-primary product-card-details">
            Chi tiết <i className="bi bi-arrow-up-right" aria-hidden="true" />
          </Link>
        </div>
      </Card.Body>
    </Card>
  );
}
