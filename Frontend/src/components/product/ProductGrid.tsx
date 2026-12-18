
import type { Product } from "../../types/product";
import ProductCard from "./ProductCard";

interface ProductGridProps {
  products: Product[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onClearFilters?: () => void;
}

export default function ProductGrid({
  products,
  loading = false,
  error = "",
  onRetry,
  onClearFilters,
}: ProductGridProps) {
  if (loading) {
    return (
      <div className="card border-0 shadow-sm rounded-4">
        <div className="card-body d-flex flex-column align-items-center justify-content-center text-center py-5">
          <div
            className="spinner-border text-primary"
            role="status"
            aria-label="Đang tải sản phẩm"
          />

          <p className="text-secondary mt-3 mb-0">
            Đang tải sản phẩm...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card border-0 shadow-sm rounded-4">
        <div className="card-body text-center py-5 px-3">
          <div className="mb-3">
            <i className="bi bi-cloud-slash display-4 text-danger" />
          </div>

          <h3 className="h5 fw-bold">
            Chưa thể tải sản phẩm
          </h3>

          <p className="text-secondary mb-4">
            {error}
          </p>

          {onRetry && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onRetry}
            >
              <i className="bi bi-arrow-clockwise me-2" />
              Thử lại
            </button>
          )}
        </div>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="card border-0 shadow-sm rounded-4">
        <div className="card-body text-center py-5 px-3">
          <div className="mb-3">
            <i className="bi bi-search display-4 text-secondary" />
          </div>

          <h3 className="h5 fw-bold">
            Không tìm thấy sản phẩm
          </h3>

          <p className="text-secondary mb-4">
            Hãy thử từ khóa khác hoặc điều chỉnh bộ lọc.
          </p>

          {onClearFilters && (
            <button
              type="button"
              className="btn btn-outline-primary"
              onClick={onClearFilters}
            >
              <i className="bi bi-arrow-counterclockwise me-2" />
              Xóa bộ lọc
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="row row-cols-2 row-cols-md-3 row-cols-xl-4 g-3 g-xl-4 align-items-stretch">
      {products.map((product) => (
        <div className="col d-flex" key={product.id}>
          <ProductCard product={product} />
        </div>
      ))}
    </div>
  );
}
