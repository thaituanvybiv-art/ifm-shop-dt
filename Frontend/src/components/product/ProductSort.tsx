
import type { ProductSort as ProductSortType } from "../../types/product";

interface ProductSortProps {
  value: ProductSortType;
  onChange: (value: ProductSortType) => void;
  disabled?: boolean;
}

export default function ProductSort({
  value,
  onChange,
  disabled = false,
}: ProductSortProps) {
  return (
    <div className="d-flex flex-wrap align-items-center gap-2">
      <label
        htmlFor="product-sort"
        className="small fw-semibold text-secondary text-nowrap mb-0"
      >
        <i className="bi bi-arrow-down-up me-2" />
        Sắp xếp:
      </label>

      <select
        id="product-sort"
        className="form-select form-select-sm"
        style={{ width: "auto", minWidth: "175px" }}
        value={value}
        disabled={disabled}
        onChange={(event) =>
          onChange(event.target.value as ProductSortType)
        }
      >
        <option value="newest">Mới nhất</option>
        <option value="price_asc">Giá thấp đến cao</option>
        <option value="price_desc">Giá cao đến thấp</option>
      </select>
    </div>
  );
}
