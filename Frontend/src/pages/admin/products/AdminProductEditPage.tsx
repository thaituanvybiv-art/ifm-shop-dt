import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { Alert, Badge, Button, Card, Col, Form, Placeholder, Row, Spinner } from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { getCategories } from "../../../services/categoryService";
import { getBrands } from "../../../services/brandService";
import type { Product } from "../../../types/product";
import type { Category } from "../../../types/category";
import type { Brand } from "../../../types/brand";
import ProductVariantsEditor from "../../../components/admin/ProductVariantsEditor";
import type { VariantDraft } from "../../../components/admin/ProductVariantsEditor";
import ProductSpecsEditor from "../../../components/admin/ProductSpecsEditor";
import { DEMO_CATALOG_MODE, demoBrands, demoCategories, findDemoProduct } from "../../../data/demoCatalog";
import { getAdminProduct, updateAdminProduct, uploadAdminProductImage } from "../../../services/adminService";
import { resolveImageUrl } from "../../../utils/imageUrl";

export default function AdminProductEditPage() {
  const { productId } = useParams<{ productId: string }>();

  const [product, setProduct] = useState<Product | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(Boolean(productId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(productId ? "" : "Không tìm thấy mã sản phẩm trên đường dẫn.");
  const [notice, setNotice] = useState("");
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([]);
  const [specs, setSpecs] = useState<Record<string, string>>({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [images, setImages] = useState<string[]>([]);

  const [form, setForm] = useState({
    name: "",
    slug: "",
    category_id: "",
    brand_id: "",
    price: "",
    stock_quantity: "",
    warranty_months: "12",
    image_url: "",
    description: "",
    status: "active",
  });

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;

    if (DEMO_CATALOG_MODE) {
      const demo = findDemoProduct(productId) ?? {
        id: Number(productId) || 901,
        name: `Sản phẩm mẫu #${productId}`,
        slug: `san-pham-mau-${productId}`,
        category_id: demoCategories[0].id,
        category_name: demoCategories[0].name,
        brand_id: demoBrands[0].id,
        brand_name: demoBrands[0].name,
        price: 12990000,
        stock_quantity: 8,
        image_url: null,
        description: "Mô tả mẫu cho giao diện quản trị sản phẩm.",
        status: "active",
      };
      Promise.resolve().then(() => {
        if (cancelled) return;
        setProduct(demo);
        setCategories(demoCategories);
        setBrands(demoBrands);
        setImages(demo.image_url ? [demo.image_url] : []);
        setForm({
          name: demo.name,
          slug: demo.slug,
          category_id: String(demo.category_id ?? demoCategories[0].id),
          brand_id: String(demo.brand_id ?? demoBrands[0].id),
          price: String(demo.price),
          stock_quantity: String(demo.stock_quantity),
          warranty_months: String(demo.warranty_months ?? 12),
          image_url: demo.image_url ?? "",
          description: demo.description ?? "",
          status: demo.status ?? "active",
        });
        setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    Promise.all([getAdminProduct(productId), getCategories(), getBrands()])
      .then(([data, categoryData, brandData]) => {
        if (cancelled) return;
        setProduct(data);
        setCategories(categoryData);
        setBrands(brandData);
        setImages(
          data.images?.map((image: { url: string }) => image.url) ??
            (data.image_url ? [data.image_url] : []),
        );
        setForm({
          name: data.name ?? "",
          slug: data.slug ?? "",
          category_id: data.category_id ? String(data.category_id) : "",
          brand_id: data.brand_id ? String(data.brand_id) : "",
          price: String(data.price ?? ""),
          stock_quantity: String(data.stock_quantity ?? 0),
          warranty_months: String(data.warranty_months ?? 12),
          image_url: data.image_url ?? "",
          description: data.description ?? "",
          status: data.status ?? "active",
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được sản phẩm.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [productId]);

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setNotice("");
  }

  async function handleImageUpload(files?: FileList | null) {
    const selectedFiles = files ? Array.from(files) : [];
    if (!selectedFiles.length) return;
    if (images.length + selectedFiles.length > 8) {
      setError("Mỗi sản phẩm tối đa 8 ảnh.");
      return;
    }
    setError("");
    setNotice("");
    setUploadingImage(true);
    try {
      const uploaded = await Promise.all(selectedFiles.map(uploadAdminProductImage));
      setImages((current) => [...current, ...uploaded]);
      if (!form.image_url) updateField("image_url", uploaded[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được ảnh lên.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim() || !form.brand_id || !form.price) {
      setError("Vui lòng nhập đầy đủ tên, thương hiệu và giá sản phẩm.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateAdminProduct(productId!, {
        ...form,
        images,
        category_id: form.category_id || null,
        brand_id: Number(form.brand_id),
        price: Number(form.price),
        warranty_months: Number(form.warranty_months || 12),
        specs,
        variants: variantDrafts
          .filter((variant) => variant.price !== "")
          .map((variant) => ({
            id: variant.id < 1_000_000_000_000 ? variant.id : undefined,
            sku: variant.sku,
            label: variant.label,
            color: variant.color,
            ram: variant.ram,
            storage: variant.storage,
            size: variant.size,
            price: Number(variant.price),
            stock: Number(variant.stock),
          })),
      });
      setNotice("Đã lưu thay đổi sản phẩm và các tổ hợp phiên bản thành công.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật sản phẩm.");
    } finally {
      setSaving(false);
    }
  }

  const totalVariantStock = variantDrafts.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);

  const initialSpecsMap: Record<string, string> = (() => {
    if (product?.specs && Object.keys(product.specs).length > 0) return product.specs;
    const map: Record<string, string> = {};
    for (const item of product?.specifications ?? []) {
      if (item.spec_name && item.spec_value) map[item.spec_name] = item.spec_value;
    }
    return map;
  })();

  return (
    <AdminLayout title="Chỉnh sửa sản phẩm">
      {/* HERO HEADER */}
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Link to="/admin/products" className="btn btn-sm btn-outline-secondary apple-btn-pill px-3">
                <i className="bi bi-arrow-left me-1" aria-hidden="true" />
                Danh sách sản phẩm
              </Link>
              {product && (
                <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
                  Mã #{product.id}
                </Badge>
              )}
              {product?.slug && (
                <Link
                  to={`/products/${product.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm btn-outline-primary apple-btn-pill px-3"
                >
                  <i className="bi bi-box-arrow-up-right me-1" aria-hidden="true" />
                  Xem ngoài cửa hàng
                </Link>
              )}
            </div>
            <h2 className="admin-hero-title mb-1">
              {form.name || "Chỉnh sửa sản phẩm"}
            </h2>
            <p className="text-secondary mb-0">
              Cập nhật thông tin, thư viện ảnh và quản lý các tổ hợp phiên bản (RAM, bộ nhớ, màu sắc).
            </p>
          </Col>

          {!loading && product && (
            <Col xs={12} lg="auto">
              <Button
                type="submit"
                form="admin-edit-product-form"
                variant="primary"
                className="apple-btn-pill px-4"
                disabled={saving || uploadingImage}
              >
                {saving ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <i className="bi bi-check-lg me-2" aria-hidden="true" />
                    Lưu thay đổi
                  </>
                )}
              </Button>
            </Col>
          )}
        </Row>
      </section>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="rounded-4 mb-4">
          <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
          {error}
        </Alert>
      )}

      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice("")} className="rounded-4 mb-4">
          <i className="bi bi-check-circle me-2" aria-hidden="true" />
          {notice}
        </Alert>
      )}

      {loading ? (
        <Card className="admin-panel p-4">
          <Placeholder animation="glow">
            <Placeholder xs={6} className="mb-3 rounded" style={{ height: 32 }} />
            <Placeholder xs={12} className="mb-3 rounded" style={{ height: 120 }} />
            <Placeholder xs={10} className="rounded" style={{ height: 80 }} />
          </Placeholder>
        </Card>
      ) : product ? (
        <Form id="admin-edit-product-form" onSubmit={handleSubmit}>
          <Row className="g-4 align-items-start">
            {/* LEFT COLUMN: INFO + IMAGES + VARIANTS */}
            <Col xs={12} xl={8}>
              <Card className="admin-panel mb-4">
                <Card.Header className="p-4">
                  <h3 className="h6 fw-bold mb-0">Thông tin sản phẩm</h3>
                </Card.Header>
                <Card.Body className="p-4">
                  <Row className="g-3">
                    <Col xs={12} md={7}>
                      <Form.Label htmlFor="edit-name">
                        Tên sản phẩm <span className="text-danger">*</span>
                      </Form.Label>
                      <Form.Control
                        id="edit-name"
                        required
                        value={form.name}
                        onChange={(e) => updateField("name", e.target.value)}
                      />
                    </Col>

                    <Col xs={12} md={5}>
                      <Form.Label htmlFor="edit-slug">Đường dẫn (Slug)</Form.Label>
                      <Form.Control
                        id="edit-slug"
                        value={form.slug}
                        onChange={(e) => updateField("slug", e.target.value)}
                      />
                    </Col>

                    <Col xs={12}>
                      <Form.Label htmlFor="edit-desc">Mô tả sản phẩm</Form.Label>
                      <Form.Control
                        id="edit-desc"
                        as="textarea"
                        rows={4}
                        value={form.description}
                        onChange={(e) => updateField("description", e.target.value)}
                      />
                    </Col>
                  </Row>
                </Card.Body>
              </Card>

              {/* GALLERY */}
              <Card className="admin-panel">
                <Card.Header className="p-4 d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div>
                    <h3 className="h6 fw-bold mb-1">Thư viện ảnh ({images.length}/8)</h3>
                    <small className="text-secondary">
                      Hỗ trợ JPEG, PNG, WebP, AVIF (tối đa 5 MB / ảnh).
                    </small>
                  </div>
                  <Form.Label
                    htmlFor="edit-image-upload"
                    className={`btn btn-sm btn-outline-primary apple-btn-pill px-3 mb-0 ${
                      uploadingImage || images.length >= 8 ? "disabled" : ""
                    }`}
                  >
                    {uploadingImage ? (
                      <>
                        <Spinner animation="border" size="sm" className="me-1" />
                        Đang tải...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-cloud-upload me-1" aria-hidden="true" />
                        Tải ảnh lên
                      </>
                    )}
                  </Form.Label>
                  <Form.Control
                    id="edit-image-upload"
                    type="file"
                    className="d-none"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    multiple
                    disabled={uploadingImage || images.length >= 8}
                    onChange={(event) => {
                      const input = event.currentTarget as HTMLInputElement;
                      void handleImageUpload(input.files);
                      input.value = "";
                    }}
                  />
                </Card.Header>

                <Card.Body className="p-4">
                  {images.length === 0 ? (
                    <div className="text-center text-secondary small py-3">
                      Chưa có ảnh nào. Bấm “Tải ảnh lên” để thêm ảnh sản phẩm.
                    </div>
                  ) : (
                    <Row className="row-cols-2 row-cols-md-4 g-3">
                      {images.map((url, index) => {
                        const isMain = form.image_url === url;
                        return (
                          <Col key={url}>
                            <div
                              className={`border rounded-4 p-2 h-100 d-flex flex-column justify-content-between ${
                                isMain ? "border-primary" : ""
                              }`}
                              style={{ background: "var(--admin-elevated)" }}
                            >
                              <div className="bg-white rounded-3 p-2 d-flex align-items-center justify-content-center" style={{ height: 112 }}>
                                <img
                                  src={resolveImageUrl(url) ?? ""}
                                  alt={`Ảnh sản phẩm ${index + 1}`}
                                  style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                                />
                              </div>
                              <div className="d-flex align-items-center justify-content-between gap-1 mt-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={isMain ? "primary" : "outline-secondary"}
                                  className="apple-btn-pill py-0 px-2 flex-grow-1"
                                  style={{ fontSize: "0.72rem" }}
                                  onClick={() => updateField("image_url", url)}
                                >
                                  {isMain ? "Ảnh chính" : "Chọn chính"}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline-danger"
                                  className="apple-btn-pill py-0 px-2"
                                  aria-label="Xóa ảnh"
                                  onClick={() => {
                                    const next = images.filter((item) => item !== url);
                                    setImages(next);
                                    if (form.image_url === url) updateField("image_url", next[0] ?? "");
                                  }}
                                >
                                  <i className="bi bi-x-lg" style={{ fontSize: "0.7rem" }} aria-hidden="true" />
                                </Button>
                              </div>
                            </div>
                          </Col>
                        );
                      })}
                    </Row>
                  )}
                </Card.Body>
              </Card>

              {/* SPECS EDITOR */}
              <ProductSpecsEditor
                key={`specs-${product.id}`}
                initialSpecs={initialSpecsMap}
                categorySlug={categories.find((c) => String(c.id) === form.category_id)?.slug}
                onChange={setSpecs}
              />

              {/* VARIANTS EDITOR WITH MODAL */}
              <ProductVariantsEditor
                key={product.id}
                initialVariants={product.variants}
                defaultPrice={form.price}
                onChange={setVariantDrafts}
              />
            </Col>

            {/* RIGHT COLUMN: PRICE, STATUS & BRAND */}
            <Col xs={12} xl={4}>
              <div className="d-grid gap-4" style={{ position: "sticky", top: 92 }}>
                <Card className="admin-panel">
                  <Card.Header className="p-4">
                    <h3 className="h6 fw-bold mb-0">Giá bán & Trạng thái</h3>
                  </Card.Header>
                  <Card.Body className="p-4 d-grid gap-3">
                    <div>
                      <Form.Label htmlFor="edit-price">
                        Giá cơ bản (₫) <span className="text-danger">*</span>
                      </Form.Label>
                      <Form.Control
                        id="edit-price"
                        type="number"
                        min={0}
                        step={1000}
                        required
                        value={form.price}
                        onChange={(e) => updateField("price", e.target.value)}
                      />
                    </div>

                    <div>
                      <Form.Label htmlFor="edit-stock">Tổng tồn kho</Form.Label>
                      <Form.Control
                        id="edit-stock"
                        type="number"
                        min={0}
                        value={variantDrafts.length > 0 ? String(totalVariantStock) : form.stock_quantity}
                        disabled={variantDrafts.length > 0}
                        onChange={(e) => updateField("stock_quantity", e.target.value)}
                      />
                      {variantDrafts.length > 0 && (
                        <Form.Text className="text-secondary">
                          Tự động cộng tổng từ {variantDrafts.length} tổ hợp phiên bản.
                        </Form.Text>
                      )}
                    </div>

                    <div>
                      <Form.Label htmlFor="edit-warranty">Bảo hành chính hãng (tháng)</Form.Label>
                      <Form.Control
                        id="edit-warranty"
                        type="number"
                        min={0}
                        max={120}
                        value={form.warranty_months}
                        onChange={(e) => updateField("warranty_months", e.target.value)}
                      />
                    </div>

                    <div>
                      <Form.Label htmlFor="edit-status">Trạng thái hiển thị</Form.Label>
                      <Form.Select
                        id="edit-status"
                        value={form.status}
                        onChange={(e) => updateField("status", e.target.value)}
                      >
                        <option value="active">Đang bán</option>
                        <option value="inactive">Ngừng bán</option>
                      </Form.Select>
                    </div>
                  </Card.Body>
                </Card>

                <Card className="admin-panel">
                  <Card.Header className="p-4">
                    <h3 className="h6 fw-bold mb-0">Phân loại & Thương hiệu</h3>
                  </Card.Header>
                  <Card.Body className="p-4 d-grid gap-3">
                    <div>
                      <Form.Label htmlFor="edit-brand">
                        Thương hiệu <span className="text-danger">*</span>
                      </Form.Label>
                      <Form.Select
                        id="edit-brand"
                        required
                        value={form.brand_id}
                        onChange={(e) => updateField("brand_id", e.target.value)}
                      >
                        <option value="">Chọn thương hiệu</option>
                        {brands.map((brand) => (
                          <option key={brand.id} value={brand.id}>
                            {brand.name}
                          </option>
                        ))}
                      </Form.Select>
                    </div>

                    {categories.length > 1 && (
                      <div>
                        <Form.Label htmlFor="edit-category">Danh mục</Form.Label>
                        <Form.Select
                          id="edit-category"
                          value={form.category_id}
                          onChange={(e) => updateField("category_id", e.target.value)}
                        >
                          <option value="">Chọn danh mục</option>
                          {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                        </Form.Select>
                      </div>
                    )}
                  </Card.Body>
                </Card>

                <div className="d-flex gap-2">
                  <Link to="/admin/products" className="btn btn-outline-secondary apple-btn-pill px-4 flex-grow-1">
                    Hủy
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    className="apple-btn-pill px-4 flex-grow-1"
                    disabled={saving || uploadingImage}
                  >
                    {saving ? <Spinner animation="border" size="sm" /> : "Lưu thay đổi"}
                  </Button>
                </div>
              </div>
            </Col>
          </Row>
        </Form>
      ) : null}
    </AdminLayout>
  );
}
