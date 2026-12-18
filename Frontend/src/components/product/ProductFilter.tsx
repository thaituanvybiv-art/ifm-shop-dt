
import type { Category } from "../../types/category";
import type { Brand } from "../../types/brand";

interface ProductFilterProps {
  categories: Category[];
  brands: Brand[];
  categoryId: string;
  brandId: string;
  onCategoryChange: (value: string) => void;
  onBrandChange: (value: string) => void;
  onClear: () => void;
  activeFilterCount?: number;
}

export default function ProductFilter({
  categories,
  brands,
  categoryId,
  brandId,
  onCategoryChange,
  onBrandChange,
  onClear,
  activeFilterCount = 0,
}: ProductFilterProps) {
  return (
    <aside aria-label="Bộ lọc sản phẩm">
      <div className="card border-0 shadow-sm rounded-4 h-100">
        <div className="card-body p-3 p-xl-4">
          <div className="d-flex align-items-center justify-content-between gap-2 border-bottom pb-3 mb-4">
            <h2 className="h6 fw-bold mb-0">
              <i className="bi bi-sliders text-primary me-2" />
              Bộ lọc
            </h2>

            <button
              type="button"
              className="btn btn-link btn-sm text-primary text-decoration-none p-0"
              onClick={onClear}
            >
              Đặt lại
            </button>
          </div>

          <div className="mb-4">
            <label
              htmlFor="product-category"
              className="form-label small fw-semibold"
            >
              <i className="bi bi-grid me-2 text-secondary" />
              Danh mục
            </label>

            <select
              id="product-category"
              className="form-select"
              value={categoryId}
              onChange={(event) =>
                onCategoryChange(event.target.value)
              }
            >
              <option value="">Tất cả danh mục</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-4">
            <label
              htmlFor="product-brand"
              className="form-label small fw-semibold"
            >
              <i className="bi bi-tags me-2 text-secondary" />
              Thương hiệu
            </label>

            <select
              id="product-brand"
              className="form-select"
              value={brandId}
              onChange={(event) =>
                onBrandChange(event.target.value)
              }
            >
              <option value="">Tất cả thương hiệu</option>

              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          <div className="border-top pt-3">
            <div className="d-flex align-items-center justify-content-between">
              <span className="small text-secondary">
                Bộ lọc đang áp dụng
              </span>

              <span
                className={`badge rounded-pill ${
                  activeFilterCount > 0
                    ? "text-bg-primary"
                    : "text-bg-light border text-secondary"
                }`}
              >
                {activeFilterCount}
              </span>
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm w-100 mt-3"
                onClick={onClear}
              >
                <i className="bi bi-arrow-counterclockwise me-2" />
                Xóa tất cả bộ lọc
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
