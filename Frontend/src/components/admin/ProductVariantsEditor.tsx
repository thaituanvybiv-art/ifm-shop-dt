import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Badge, Button, Card, Col, Form, Modal, Row, Table } from "react-bootstrap";
import type { ProductVariant } from "../../types/product";

export type VariantDraft = {
  id: number;
  sku: string;
  label: string;
  color: string;
  ram: string;
  storage: string;
  size: string;
  price: string;
  stock: string;
};

interface ProductVariantsEditorProps {
  initialVariants?: ProductVariant[];
  defaultPrice?: string;
  onChange?: (variants: VariantDraft[]) => void;
}

const RAM_PRESETS = ["4GB", "6GB", "8GB", "12GB", "16GB"] as const;
const STORAGE_PRESETS = ["64GB", "128GB", "256GB", "512GB", "1TB"] as const;

function toDraft(variant: ProductVariant): VariantDraft {
  return {
    id: variant.id,
    sku: variant.sku ?? "",
    label: variant.variant_name ?? "",
    color: variant.color ?? "",
    ram: variant.ram ?? "",
    storage: variant.storage ?? "",
    size: variant.size ?? "",
    price: String(variant.price ?? ""),
    stock: String(variant.stock_quantity ?? 0),
  };
}

function createEmptyDraft(defaultPrice = ""): Omit<VariantDraft, "id"> {
  return {
    sku: "",
    label: "",
    color: "",
    ram: "",
    storage: "",
    size: "",
    price: defaultPrice,
    stock: "5",
  };
}

function formatVnd(value: string | number): string {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? `${num.toLocaleString("vi-VN")} ₫` : "—";
}

export default function ProductVariantsEditor({
  initialVariants = [],
  defaultPrice = "",
  onChange,
}: ProductVariantsEditorProps) {
  const [variants, setVariants] = useState<VariantDraft[]>(() =>
    initialVariants.length ? initialVariants.map(toDraft) : [],
  );

  // Modal state for adding or editing a variant ("tổ hợp")
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Omit<VariantDraft, "id">>(() => createEmptyDraft(defaultPrice));
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    onChange?.(variants);
  }, [variants, onChange]);

  function commit(next: VariantDraft[]) {
    setVariants(next);
    onChange?.(next);
  }

  function openAddModal() {
    setEditingId(null);
    setDraft(createEmptyDraft(defaultPrice));
    setModalError("");
    setModalOpen(true);
  }

  function openEditModal(variant: VariantDraft) {
    setEditingId(variant.id);
    setDraft({
      sku: variant.sku,
      label: variant.label,
      color: variant.color,
      ram: variant.ram,
      storage: variant.storage,
      size: variant.size,
      price: variant.price,
      stock: variant.stock,
    });
    setModalError("");
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingId(null);
    setModalError("");
  }

  function handleConfirmVariant(event: FormEvent) {
    event.preventDefault();
    event.stopPropagation();

    const priceNum = Number(draft.price);
    const stockNum = Number(draft.stock);
    if (!draft.price.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setModalError("Vui lòng nhập giá bán hợp lệ (lớn hơn hoặc bằng 0).");
      return;
    }
    if (!Number.isSafeInteger(stockNum) || stockNum < 0) {
      setModalError("Số lượng tồn kho phải là số nguyên không âm.");
      return;
    }

    const autoLabel =
      draft.label.trim() ||
      [draft.ram.trim(), draft.storage.trim(), draft.color.trim()].filter(Boolean).join(" / ") ||
      `Phiên bản ${variants.length + 1}`;

    const normalized: Omit<VariantDraft, "id"> = {
      ...draft,
      label: autoLabel,
      color: draft.color.trim(),
      ram: draft.ram.trim(),
      storage: draft.storage.trim(),
      sku: draft.sku.trim(),
      price: String(priceNum),
      stock: String(stockNum),
    };

    if (editingId !== null) {
      commit(variants.map((v) => (v.id === editingId ? { ...normalized, id: editingId } : v)));
    } else {
      commit([...variants, { ...normalized, id: Date.now() }]);
    }
    closeModal();
  }

  function handleRemove(id: number) {
    commit(variants.filter((v) => v.id !== id));
  }

  const totalStock = variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);

  return (
    <>
      <Card className="admin-panel mt-4">
        <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h3 className="h6 fw-bold mb-1">
              Màu sắc & Phiên bản (Tổ hợp)
              <Badge bg="primary-subtle" text="primary" pill className="ms-2 px-2 py-1">
                {variants.length} tổ hợp · Tổng tồn {totalStock}
              </Badge>
            </h3>
            <small className="text-secondary">
              Bấm “Thêm tổ hợp” để điền cấu hình, giá bán và tồn kho riêng cho từng phiên bản.
            </small>
          </div>
          <Button
            type="button"
            size="sm"
            variant="primary"
            className="apple-btn-pill px-3"
            onClick={openAddModal}
          >
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            Thêm tổ hợp
          </Button>
        </Card.Header>

        {variants.length === 0 ? (
          <Card.Body className="p-4 text-center">
            <i className="bi bi-layers fs-2 text-secondary d-block mb-2" aria-hidden="true" />
            <div className="fw-semibold small mb-1">Chưa có tổ hợp phiên bản nào</div>
            <p className="small text-secondary mb-3">
              Thêm các phiên bản RAM / Bộ nhớ / Màu sắc để khách hàng dễ chọn khi mua.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline-primary"
              className="apple-btn-pill px-3"
              onClick={openAddModal}
            >
              <i className="bi bi-plus-lg me-1" aria-hidden="true" />
              Thêm tổ hợp đầu tiên
            </Button>
          </Card.Body>
        ) : (
          <div className="table-responsive">
            <Table hover className="admin-table mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Phiên bản / Màu sắc</th>
                  <th>Cấu hình</th>
                  <th>Mã SKU</th>
                  <th className="text-end">Giá bán</th>
                  <th className="text-end">Tồn kho</th>
                  <th className="pe-4 text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((variant, index) => {
                  const stock = Number(variant.stock || 0);
                  const stockTone = stock <= 0 ? "danger" : stock <= 5 ? "warning" : "success";
                  return (
                    <tr key={variant.id} className="admin-order-row">
                      <td className="ps-4">
                        <div className="fw-semibold small">
                          {variant.label || `Tổ hợp ${index + 1}`}
                        </div>
                        {variant.color && (
                          <small className="text-secondary">Màu: {variant.color}</small>
                        )}
                      </td>
                      <td>
                        <div className="d-flex flex-wrap gap-1">
                          {variant.ram && (
                            <Badge bg="secondary-subtle" text="secondary" pill className="px-2 py-1">
                              {variant.ram}
                            </Badge>
                          )}
                          {variant.storage && (
                            <Badge bg="secondary-subtle" text="secondary" pill className="px-2 py-1">
                              {variant.storage}
                            </Badge>
                          )}
                          {!variant.ram && !variant.storage && (
                            <span className="small text-secondary">—</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <code className="small">{variant.sku || "Tự tạo khi lưu"}</code>
                      </td>
                      <td className="text-end admin-money small text-nowrap">
                        {formatVnd(variant.price)}
                      </td>
                      <td className="text-end">
                        <Badge bg={`${stockTone}-subtle`} text={stockTone} pill className="px-2 py-1">
                          {stock <= 0 ? "Hết hàng" : `${stock} máy`}
                        </Badge>
                      </td>
                      <td className="pe-4 text-end text-nowrap">
                        <div className="d-inline-flex gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline-primary"
                            className="apple-btn-pill px-3"
                            onClick={() => openEditModal(variant)}
                          >
                            <i className="bi bi-pencil me-1" aria-hidden="true" />
                            Sửa
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline-danger"
                            className="apple-btn-pill px-2"
                            aria-label={`Xóa tổ hợp ${variant.label || index + 1}`}
                            onClick={() => handleRemove(variant.id)}
                          >
                            <i className="bi bi-trash3" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {/* ADD / EDIT VARIANT MODAL */}
      <Modal show={modalOpen} onHide={closeModal} centered size="lg">
        <Form onSubmit={handleConfirmVariant}>
          <Modal.Header closeButton>
            <Modal.Title className="h6 fw-bold">
              <i className={`bi ${editingId !== null ? "bi-pencil-square" : "bi-plus-circle"} text-primary me-2`} aria-hidden="true" />
              {editingId !== null ? "Chỉnh sửa tổ hợp phiên bản" : "Thêm tổ hợp phiên bản mới"}
            </Modal.Title>
          </Modal.Header>

          <Modal.Body className="p-4">
            {modalError && (
              <div className="alert alert-danger py-2 small rounded-3 mb-3">
                <i className="bi bi-exclamation-circle me-2" aria-hidden="true" />
                {modalError}
              </div>
            )}

            <Row className="g-3">
              {/* RAM with quick chips */}
              <Col xs={12} md={6}>
                <Form.Label htmlFor="var-ram" className="small fw-semibold">RAM</Form.Label>
                <Form.Control
                  id="var-ram"
                  placeholder="Ví dụ: 8GB, 12GB..."
                  value={draft.ram}
                  onChange={(e) => setDraft((prev) => ({ ...prev, ram: e.target.value }))}
                />
                <div className="d-flex flex-wrap gap-1 mt-2">
                  {RAM_PRESETS.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="sm"
                      variant={draft.ram === preset ? "primary" : "outline-secondary"}
                      className="apple-btn-pill py-0 px-2"
                      style={{ fontSize: "0.75rem" }}
                      onClick={() => setDraft((prev) => ({ ...prev, ram: preset }))}
                    >
                      {preset}
                    </Button>
                  ))}
                </div>
              </Col>

              {/* Storage with quick chips */}
              <Col xs={12} md={6}>
                <Form.Label htmlFor="var-storage" className="small fw-semibold">Dung lượng bộ nhớ</Form.Label>
                <Form.Control
                  id="var-storage"
                  placeholder="Ví dụ: 128GB, 256GB..."
                  value={draft.storage}
                  onChange={(e) => setDraft((prev) => ({ ...prev, storage: e.target.value }))}
                />
                <div className="d-flex flex-wrap gap-1 mt-2">
                  {STORAGE_PRESETS.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="sm"
                      variant={draft.storage === preset ? "primary" : "outline-secondary"}
                      className="apple-btn-pill py-0 px-2"
                      style={{ fontSize: "0.75rem" }}
                      onClick={() => setDraft((prev) => ({ ...prev, storage: preset }))}
                    >
                      {preset}
                    </Button>
                  ))}
                </div>
              </Col>

              <Col xs={12} md={6}>
                <Form.Label htmlFor="var-color" className="small fw-semibold">Màu sắc</Form.Label>
                <Form.Control
                  id="var-color"
                  placeholder="Ví dụ: Titan Tự Nhiên, Đen, Xanh..."
                  value={draft.color}
                  onChange={(e) => setDraft((prev) => ({ ...prev, color: e.target.value }))}
                />
              </Col>

              <Col xs={12} md={6}>
                <Form.Label htmlFor="var-label" className="small fw-semibold">
                  Tên hiển thị tổ hợp <span className="text-secondary fw-normal">(tự tạo nếu để trống)</span>
                </Form.Label>
                <Form.Control
                  id="var-label"
                  placeholder="Ví dụ: 8GB / 256GB / Đen"
                  value={draft.label}
                  onChange={(e) => setDraft((prev) => ({ ...prev, label: e.target.value }))}
                />
              </Col>

              <Col xs={12} md={4}>
                <Form.Label htmlFor="var-price" className="small fw-semibold">
                  Giá phiên bản (₫) <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  id="var-price"
                  type="number"
                  min={0}
                  step={1000}
                  required
                  placeholder="15990000"
                  value={draft.price}
                  onChange={(e) => setDraft((prev) => ({ ...prev, price: e.target.value }))}
                />
              </Col>

              <Col xs={6} md={4}>
                <Form.Label htmlFor="var-stock" className="small fw-semibold">
                  Tồn kho <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  id="var-stock"
                  type="number"
                  min={0}
                  required
                  value={draft.stock}
                  onChange={(e) => setDraft((prev) => ({ ...prev, stock: e.target.value }))}
                />
              </Col>

              <Col xs={6} md={4}>
                <Form.Label htmlFor="var-sku" className="small fw-semibold">
                  Mã SKU <span className="text-secondary fw-normal">(tùy chọn)</span>
                </Form.Label>
                <Form.Control
                  id="var-sku"
                  placeholder="Tự tạo nếu để trống"
                  value={draft.sku}
                  onChange={(e) => setDraft((prev) => ({ ...prev, sku: e.target.value }))}
                />
              </Col>
            </Row>
          </Modal.Body>

          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-4"
              onClick={closeModal}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" className="apple-btn-pill px-4">
              <i className="bi bi-check-lg me-2" aria-hidden="true" />
              {editingId !== null ? "Xác nhận cập nhật" : "Xác nhận thêm tổ hợp"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}
