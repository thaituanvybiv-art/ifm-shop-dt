import {
  findProductByIdentifier,
  findProducts,
  type ProductFilters,
} from "../repositories/product.repository";

export class HttpError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
  }
}

function validatePositiveId(value: number | undefined, fieldName: string): void {
  if (value !== undefined && (!Number.isSafeInteger(value) || value <= 0)) {
    throw new HttpError(400, `${fieldName} phải là số nguyên dương.`);
  }
}

export async function getProducts(filters: ProductFilters) {
  validatePositiveId(filters.categoryId, "categoryId");
  validatePositiveId(filters.brandId, "brandId");
  if (
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
  ) {
    throw new HttpError(400, "Giá tối thiểu không được lớn hơn giá tối đa.");
  }
  const keyword = filters.q?.trim();
  if (keyword && keyword.length > 200) {
    throw new HttpError(400, "Từ khóa tìm kiếm không được vượt quá 200 ký tự.");
  }
  return findProducts({ ...filters, q: keyword || undefined, sort: filters.sort ?? "newest" });
}

export async function getProductDetail(identifier: string) {
  const value = identifier.trim();
  if (!value || value.length > 200) throw new HttpError(400, "Slug hoặc mã sản phẩm không hợp lệ.");
  const product = await findProductByIdentifier(value);
  if (!product) throw new HttpError(404, "Không tìm thấy sản phẩm hoặc sản phẩm không còn hoạt động.");
  return product;
}
