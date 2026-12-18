import type { Request, Response, NextFunction } from "express";
import { getProductDetail, getProducts, HttpError } from "../services/product.service";

function routeParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function readOptionalId(value: unknown, fieldName: string): number | undefined {
  if (value === undefined || value === "") return undefined;
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new HttpError(400, `${fieldName} phải là số nguyên dương.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > 2147483647) {
    throw new HttpError(400, `${fieldName} không hợp lệ.`);
  }
  return parsed;
}

function readOptionalNonNegativeNumber(value: unknown, fieldName: string): number | undefined {
  if (value === undefined || value === "") return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new HttpError(400, `${fieldName} phải là số không âm.`);
  }
  return parsed;
}

function readOptionalSlug(value: unknown, fieldName: string): string | undefined {
  if (value === undefined || value === "") return undefined;
  if (typeof value !== "string") throw new HttpError(400, `${fieldName} không hợp lệ.`);
  const slug = value.trim().toLowerCase();
  if (!slug) return undefined;
  if (slug.length > 160 || !/^[a-z0-9-]+$/.test(slug)) {
    throw new HttpError(400, `${fieldName} không hợp lệ.`);
  }
  return slug;
}

export async function listProducts(req: Request, res: Response, next: NextFunction) {
  try {
    const sort = typeof req.query.sort === "string" ? req.query.sort : "newest";
    const allowed = ["newest", "price_asc", "price_desc"] as const;
    if (!allowed.includes(sort as (typeof allowed)[number])) {
      throw new HttpError(400, "Kiểu sắp xếp không hợp lệ.");
    }
    const data = await getProducts({
      q: typeof req.query.q === "string" ? req.query.q : undefined,
      // Hỗ trợ cả camelCase (cũ) và snake_case (mới) để tương thích ngược hoàn toàn
      categoryId: readOptionalId(req.query.categoryId ?? req.query.category_id, "category_id"),
      categorySlug: readOptionalSlug(req.query.category_slug ?? req.query.categorySlug ?? req.query.category, "category_slug"),
      brandId: readOptionalId(req.query.brandId ?? req.query.brand_id, "brand_id"),
      brandSlug: readOptionalSlug(req.query.brand_slug ?? req.query.brandSlug ?? req.query.brand, "brand_slug"),
      minPrice: readOptionalNonNegativeNumber(req.query.min_price ?? req.query.minPrice, "min_price"),
      maxPrice: readOptionalNonNegativeNumber(req.query.max_price ?? req.query.maxPrice, "max_price"),
      sort: sort as (typeof allowed)[number],
    });
    res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
}

export async function getProductByIdentifier(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await getProductDetail(routeParam(req.params.identifier));
    res.status(200).json({ success: true, data: product });
  } catch (error) { next(error); }
}
