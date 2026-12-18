import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "../../../layouts/AdminLayout";
import { getCategories } from "../../../services/categoryService";
import { getBrands } from "../../../services/brandService";
import type { Category } from "../../../types/category";
import type { Brand } from "../../../types/brand";
import ProductVariantsEditor from "../../../components/admin/ProductVariantsEditor";
import type { VariantDraft } from "../../../components/admin/ProductVariantsEditor";
import ProductSpecsEditor from "../../../components/admin/ProductSpecsEditor";
import { DEMO_CATALOG_MODE, demoBrands, demoCategories } from "../../../data/demoCatalog";
import { createAdminProduct, uploadAdminProductImage } from "../../../services/adminService";
import { resolveImageUrl } from "../../../utils/imageUrl";

export default function AdminProductCreatePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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
    stock_quantity: "0",
    warranty_months: "12",
    image_url: "",
    description: "",
    status: "active",
  });

  useEffect(() => {
    if (DEMO_CATALOG_MODE) {
      setCategories(demoCategories);
      setBrands(demoBrands);
      setNotice("Đang làm việc với danh mục và hãng trưng bày; biểu mẫu chưa lưu dữ liệu thật.");
      setLoading(false);
      return;
    }
    Promise.all([getCategories(), getBrands()])
      .then(([categoryData, brandData]) => {
        setCategories(categoryData);
        setBrands(brandData);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Không tải được danh mục và thương hiệu.");
      })
      .finally(() => setLoading(false));
  }, []);

  function updateField(
    field: keyof typeof form,
    value: string,
  ) {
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.name.trim() || !form.brand_id || !form.price) {
      setNotice("Vui lòng nhập tên, thương hiệu và giá sản phẩm.");
      return;
    }

    try {
      setError("");
      const created = await createAdminProduct({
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
      setNotice("Đã lưu sản phẩm vào cơ sở dữ liệu.");
      window.location.href = `/admin/products/${created.id}/edit`;
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể lưu sản phẩm."); }
  }

  return (
    <AdminLayout title="Thêm sản phẩm">
      <div className="d-flex align-items-center gap-2 mb-4">
        <Link to="/admin/products" className="btn btn-light border">
          <i className="bi bi-arrow-left" />
        </Link>
        <div>
          <h2 className="h4 fw-bold mb-1">Thêm sản phẩm mới</h2>
          <p className="text-secondary mb-0">
            Nhập thông tin sản phẩm cần đăng bán.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {notice && (
        <div className="alert alert-warning">
          <i className="bi bi-info-circle me-2" />
          {notice}
        </div>
      )}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
          <p className="text-secondary mt-2">Đang tải dữ liệu biểu mẫu...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="row g-4">
            <div className="col-12 col-xl-8">
              <div className="card border-0 shadow-sm">
                <div className="card-header bg-white py-3">
                  <h3 className="h6 fw-bold mb-0">Thông tin cơ bản</h3>
                </div>
                <div className="card-body">
                  <div className="mb-3">
                    <label className="form-label">Tên sản phẩm *</label>
                    <input
                      className="form-control"
                      value={form.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      required
                      placeholder="Nhập tên sản phẩm"
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Slug</label>
                    <input
                      className="form-control"
                      value={form.slug}
                      onChange={(e) => updateField("slug", e.target.value)}
                      placeholder="ten-san-pham"
                    />
                    <div className="form-text">
                      Để trống nếu backend tự tạo slug.
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Mô tả</label>
                    <textarea
                      className="form-control"
                      rows={5}
                      value={form.description}
                      onChange={(e) =>
                        updateField("description", e.target.value)
                      }
                      placeholder="Mô tả chi tiết sản phẩm..."
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Ảnh sản phẩm ({images.length}/8)</label>
                    <input type="file" className="form-control" accept="image/jpeg,image/png,image/webp,image/avif" multiple disabled={uploadingImage || images.length >= 8} onChange={(event) => { void handleImageUpload(event.target.files); event.currentTarget.value = ""; }} />
                    <div className="form-text">Chọn tối đa 8 ảnh. Mỗi ảnh JPEG, PNG, WebP hoặc AVIF, dung lượng tối đa 5 MB.</div>
                    {uploadingImage && <div className="small text-primary mt-2"><span className="spinner-border spinner-border-sm me-2"/>Đang tải ảnh lên...</div>}
                  </div>

                  {images.length > 0 && <div className="row row-cols-2 row-cols-md-4 g-3">{images.map((url, index) => <div className="col" key={url}><div className="border rounded-3 p-2 h-100"><img src={resolveImageUrl(url) ?? ""} alt={`Ảnh sản phẩm ${index + 1}`} className="w-100 bg-white rounded" style={{height:140,objectFit:"contain"}}/><div className="d-flex flex-wrap justify-content-between gap-1 mt-2"><button type="button" className={`btn btn-sm ${form.image_url===url?"btn-primary":"btn-outline-primary"}`} onClick={()=>updateField("image_url",url)}>{form.image_url===url?"Ảnh chính":"Đặt làm ảnh chính"}</button><button type="button" className="btn btn-sm btn-outline-danger" onClick={()=>{const next=images.filter(item=>item!==url);setImages(next);if(form.image_url===url)updateField("image_url",next[0]??"")}} aria-label="Xóa ảnh">×</button></div></div></div>)}</div>}
                </div>
              </div>
            </div>

            <div className="col-12 col-xl-4">
              <div className="card border-0 shadow-sm mb-4">
                <div className="card-header bg-white py-3">
                  <h3 className="h6 fw-bold mb-0">Giá và tồn kho</h3>
                </div>
                <div className="card-body">
                  <label className="form-label">Giá bán (VNĐ) *</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    className="form-control mb-3"
                    value={form.price}
                    onChange={(e) => updateField("price", e.target.value)}
                    required
                  />

                  <label className="form-label">Số lượng tồn kho</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control mb-3"
                    value={form.stock_quantity}
                    onChange={(e) =>
                      updateField("stock_quantity", e.target.value)
                    }
                  />

                  <label className="form-label">Bảo hành chính hãng (tháng)</label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    className="form-control mb-3"
                    value={form.warranty_months}
                    onChange={(e) =>
                      updateField("warranty_months", e.target.value)
                    }
                  />

                  <label className="form-label">Trạng thái</label>
                  <select
                    className="form-select"
                    value={form.status}
                    onChange={(e) => updateField("status", e.target.value)}
                  >
                    <option value="active">Đang bán</option>
                    <option value="inactive">Ngừng bán</option>
                  </select>
                </div>
              </div>

              <div className="card border-0 shadow-sm">
                <div className="card-header bg-white py-3">
                  <h3 className="h6 fw-bold mb-0">Phân loại</h3>
                </div>
                <div className="card-body">
                  <label className="form-label">Danh mục</label>
                  <select
                    className="form-select mb-3"
                    value={form.category_id}
                    onChange={(e) =>
                      updateField("category_id", e.target.value)
                    }
                  >
                    <option value="">Chọn danh mục</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>

                  <label className="form-label">Thương hiệu *</label>
                  <select
                    className="form-select"
                    value={form.brand_id}
                    onChange={(e) => updateField("brand_id", e.target.value)}
                    required
                  >
                    <option value="">Chọn thương hiệu</option>
                    {brands.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <ProductSpecsEditor
            categorySlug={categories.find((c) => String(c.id) === form.category_id)?.slug}
            onChange={setSpecs}
          />

          <ProductVariantsEditor onChange={setVariantDrafts} />

          <div className="d-flex justify-content-end gap-2 mt-4">
            <Link to="/admin/products" className="btn btn-light border">
              Hủy
            </Link>
            <button type="submit" className="btn btn-primary" disabled={uploadingImage}>
              <i className="bi bi-check-lg me-2" />
              Kiểm tra và lưu
            </button>
          </div>
        </form>
      )}
    </AdminLayout>
  );
}
