import type { Brand } from "../types/brand";
import type { Category } from "../types/category";
import type { Product } from "../types/product";

export const PHONE_BRAND_NAMES = [
  "Apple", "Samsung", "Xiaomi", "OPPO", "Huawei", "realme", "vivo",
  "Google Pixel", "OnePlus", "Motorola", "Nothing", "Honor", "Nubia",
  "ASUS", "Sony", "Tecno", "Infinix", "ZTE", "Meizu", "Black Shark",
];

export const PHONE_SEGMENTS = [
  { id: "all", label: "Tất cả điện thoại", icon: "bi-phone" },
  { id: "ios", label: "iPhone (iOS)", icon: "bi-apple" },
  { id: "flagship", label: "Android Flagship", icon: "bi-stars" },
  { id: "gaming", label: "Điện thoại Gaming", icon: "bi-controller" },
  { id: "value", label: "Pin trâu · Giá tốt", icon: "bi-battery-charging" },
] as const;

export const PHONE_PRICE_RANGES = [
  { id: "under-5", label: "Dưới 5 triệu", min: 0, max: 5_000_000 },
  { id: "5-10", label: "5 – 10 triệu", min: 5_000_000, max: 10_000_000 },
  { id: "10-20", label: "10 – 20 triệu", min: 10_000_000, max: 20_000_000 },
  { id: "over-20", label: "Trên 20 triệu", min: 20_000_000, max: Number.POSITIVE_INFINITY },
] as const;

export const PHONE_STORAGE_OPTIONS = ["128GB", "256GB", "512GB", "1TB"] as const;

export function normalizePhoneText(value: unknown): string {
  return String(value ?? "")
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

export function isPhoneCategory(category: Category): boolean {
  const text = normalizePhoneText(`${category.name} ${category.slug}`);
  return text.includes("dien thoai") || text.includes("smartphone") || text.includes("mobile phone");
}

export function isPhoneProduct(product: Product): boolean {
  const category = normalizePhoneText(product.category_name);
  return category.includes("dien thoai") || category.includes("smartphone") || category.includes("mobile phone");
}

export function isActivePhoneProduct(product: Product): boolean {
  return isPhoneProduct(product) && product.status === "active";
}

export function getPhoneBrands(brands: Brand[]): Brand[] {
  const allowed = new Set(PHONE_BRAND_NAMES.map(normalizePhoneText));
  return brands
    .filter((brand) => brand.slug !== "chua-xac-dinh" && allowed.has(normalizePhoneText(brand.name)))
    .filter((brand) => brand.product_count === undefined || Number(brand.product_count) > 0);
}

function searchablePhoneText(product: Product): string {
  return normalizePhoneText([
    product.name,
    product.brand_name,
    product.description,
    ...(product.variants ?? []).flatMap((variant) => [variant.ram, variant.storage, variant.variant_name]),
    ...(product.specifications ?? []).flatMap((specification) => [specification.spec_name, specification.spec_value]),
  ].join(" "));
}

export function matchesPhoneSegment(product: Product, segmentId: string): boolean {
  if (segmentId === "all") return true;
  const brand = normalizePhoneText(product.brand_name);
  const text = searchablePhoneText(product);
  const price = Number(product.price);

  if (segmentId === "ios") return brand === "apple" || text.includes("iphone");
  if (segmentId === "flagship") return brand !== "apple" && price >= 20_000_000;
  if (segmentId === "gaming") return /gaming|rog phone|redmagic|nubia|black shark|legion phone|gaming phone/.test(text);
  if (segmentId === "value") return price > 0 && price <= 10_000_000;
  return true;
}

export function matchesPhonePrice(product: Product, rangeId: string): boolean {
  if (!rangeId) return true;
  const range = PHONE_PRICE_RANGES.find((item) => item.id === rangeId);
  if (!range) return true;
  const price = Number(product.price);
  return Number.isFinite(price) && price >= range.min && price < range.max;
}

export function matchesPhoneStorage(product: Product, storage: string): boolean {
  if (!storage) return true;
  const wanted = normalizePhoneText(storage).replace(/\s+/g, "");
  const candidateValues = [
    product.name,
    ...(product.variants ?? []).map((variant) => variant.storage),
  ];
  return candidateValues.some((value) => normalizePhoneText(value).replace(/\s+/g, "").includes(wanted));
}
