import { useMemo, useState } from "react";
import { Badge, Button, Modal, Table } from "react-bootstrap";
import { Link } from "react-router-dom";
import { useCompare } from "../../hooks/useCompare";
import type { Product } from "../../types/product";
import { resolveImageUrl } from "../../utils/imageUrl";

function formatPrice(value: number | string) {
  const price = Number(value);
  return Number.isFinite(price)
    ? new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0,
      }).format(price)
    : "Liên hệ";
}

function getProductSpecsMap(product: Product): Record<string, string> {
  if (product.specs && Object.keys(product.specs).length > 0) {
    return product.specs;
  }
  const map: Record<string, string> = {};
  for (const spec of product.specifications ?? []) {
    if (spec.spec_name && spec.spec_value) {
      map[spec.spec_name] = spec.spec_value;
    }
  }
  return map;
}

export default function CompareTray() {
  const { products, removeProduct, clear } = useCompare();
  const [show, setShow] = useState(false);

  const specMaps = useMemo(
    () => products.map((product) => getProductSpecsMap(product)),
    [products],
  );

  const dynamicSpecKeys = useMemo(() => {
    const keys: string[] = [];
    const seen = new Set<string>();
    for (const map of specMaps) {
      for (const key of Object.keys(map)) {
        const normalized = key.trim();
        if (normalized && !seen.has(normalized)) {
          seen.add(normalized);
          keys.push(normalized);
        }
      }
    }
    return keys;
  }, [specMaps]);

  const hasVariantRam = useMemo(
    () => products.some((p) => (p.variants ?? []).some((v) => Boolean(v.ram))),
    [products],
  );
  const hasVariantStorage = useMemo(
    () => products.some((p) => (p.variants ?? []).some((v) => Boolean(v.storage))),
    [products],
  );
  const hasVariantSize = useMemo(
    () => products.some((p) => (p.variants ?? []).some((v) => Boolean(v.size))),
    [products],
  );

  if (!products.length) return null;

  return (
    <>
      <div className="phone-compare-tray" role="region" aria-label="Sản phẩm đang so sánh">
        <div className="container d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-arrow-left-right fs-5" />
            <strong>So sánh sản phẩm</strong>
            <Badge bg="light" text="dark">
              {products.length}/4
            </Badge>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            {products.map((product) => (
              <span className="phone-compare-chip" key={product.id}>
                {product.name}
                <button
                  type="button"
                  onClick={() => removeProduct(product.id)}
                  aria-label={`Bỏ ${product.name} khỏi so sánh`}
                >
                  ×
                </button>
              </span>
            ))}
            <Button variant="light" size="sm" onClick={() => setShow(true)} disabled={products.length < 2}>
              So sánh ngay
            </Button>
            <Button variant="outline-light" size="sm" onClick={clear}>
              Xóa
            </Button>
          </div>
        </div>
      </div>
      <Modal show={show} onHide={() => setShow(false)} size="xl" centered contentClassName="phone-compare-modal">
        <Modal.Header closeButton>
          <Modal.Title>So sánh sản phẩm</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="table-responsive">
            <Table bordered className="align-middle mb-0">
              <thead>
                <tr>
                  <th style={{ minWidth: 160 }}>Thông tin</th>
                  {products.map((product) => (
                    <th key={product.id}>{product.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>Ảnh</th>
                  {products.map((product) => (
                    <td key={product.id}>
                      <img
                        className="phone-compare-image"
                        src={resolveImageUrl(product.image_url) ?? undefined}
                        alt={product.name}
                      />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th>Danh mục</th>
                  {products.map((product) => (
                    <td key={product.id}>{product.category_name || "—"}</td>
                  ))}
                </tr>
                <tr>
                  <th>Thương hiệu</th>
                  {products.map((product) => (
                    <td key={product.id}>{product.brand_name || "—"}</td>
                  ))}
                </tr>
                <tr>
                  <th>Giá tham khảo</th>
                  {products.map((product) => (
                    <td key={product.id} className="fw-bold text-primary">
                      {formatPrice(product.price)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th>Bảo hành</th>
                  {products.map((product) => {
                    const months = Number(product.warranty_months ?? 12);
                    return (
                      <td key={product.id}>
                        {months > 0 ? `${months} tháng chính hãng` : "Theo chính sách hãng"}
                      </td>
                    );
                  })}
                </tr>
                {hasVariantRam && (
                  <tr>
                    <th>Tùy chọn RAM</th>
                    {products.map((product) => (
                      <td key={product.id}>
                        {[...new Set((product.variants ?? []).map((variant) => variant.ram).filter(Boolean))].join(", ") || "—"}
                      </td>
                    ))}
                  </tr>
                )}
                {hasVariantStorage && (
                  <tr>
                    <th>Tùy chọn bộ nhớ</th>
                    {products.map((product) => (
                      <td key={product.id}>
                        {[...new Set((product.variants ?? []).map((variant) => variant.storage).filter(Boolean))].join(", ") || "—"}
                      </td>
                    ))}
                  </tr>
                )}
                {hasVariantSize && (
                  <tr>
                    <th>Kích thước / Phiên bản</th>
                    {products.map((product) => (
                      <td key={product.id}>
                        {[...new Set((product.variants ?? []).map((variant) => variant.size).filter(Boolean))].join(", ") || "—"}
                      </td>
                    ))}
                  </tr>
                )}
                {dynamicSpecKeys.map((specKey) => (
                  <tr key={specKey}>
                    <th>{specKey}</th>
                    {products.map((product, index) => (
                      <td key={product.id}>{specMaps[index]?.[specKey] || "—"}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th>Tồn kho</th>
                  {products.map((product) => (
                    <td key={product.id}>
                      {Number(product.stock_quantity) > 0 ? `Còn ${product.stock_quantity}` : "Liên hệ"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th>Mô tả</th>
                  {products.map((product) => (
                    <td key={product.id}>{product.description || "—"}</td>
                  ))}
                </tr>
                <tr>
                  <th>Chi tiết</th>
                  {products.map((product) => (
                    <td key={product.id}>
                      <Link
                        to={`/products/${encodeURIComponent(product.slug || String(product.id))}`}
                        onClick={() => setShow(false)}
                      >
                        Xem sản phẩm
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </Table>
          </div>
        </Modal.Body>
      </Modal>
    </>
  );
}
