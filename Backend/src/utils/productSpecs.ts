/**
 * Helpers chuẩn hóa và parse cột Products.Specifications (MySQL JSON).
 * Luôn trả về object phẳng Record<string, string>, không bao giờ trả chuỗi JSON bị escape.
 */

export type ProductSpecsMap = Record<string, string>;

export interface LegacySpecRow {
  id: number;
  spec_group: string | null;
  spec_name: string;
  spec_value: string;
  sort_order: number;
}

/** Parse giá trị cột JSON từ MySQL (string hoặc object) thành Record<string, string>. */
export function parseSpecificationsJson(raw: unknown): ProductSpecsMap {
  if (!raw) return {};

  let value: unknown = raw;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return {};
    try {
      value = JSON.parse(trimmed);
    } catch {
      return {};
    }
  }

  if (Array.isArray(value)) {
    const out: ProductSpecsMap = {};
    for (const item of value) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const key = String(rec.spec_name ?? rec.name ?? rec.key ?? "").trim();
      const val = String(rec.spec_value ?? rec.value ?? "").trim();
      if (key && val) out[key.slice(0, 150)] = val.slice(0, 500);
    }
    return out;
  }

  if (typeof value === "object" && value !== null) {
    const out: ProductSpecsMap = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const key = k.trim();
      const val = v === null || v === undefined ? "" : String(v).trim();
      if (key && val) out[key.slice(0, 150)] = val.slice(0, 500);
    }
    return out;
  }

  return {};
}

/** Chuẩn hóa input từ Admin (object, JSON string, hoặc mảng legacy) để lưu vào DB. */
export function normalizeSpecificationsInput(raw: unknown): ProductSpecsMap | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return {};
  return parseSpecificationsJson(raw);
}

/** Chuyển object thông số sang mảng legacy { spec_name, spec_value } để tương thích ngược Frontend cũ. */
export function specsObjectToLegacyArray(specs: ProductSpecsMap): LegacySpecRow[] {
  return Object.entries(specs).map(([spec_name, spec_value], index) => ({
    id: index + 1,
    spec_group: null,
    spec_name,
    spec_value,
    sort_order: index,
  }));
}
