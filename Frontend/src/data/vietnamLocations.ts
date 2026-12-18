export interface ProvinceOption {
  code: number;
  name: string;
  aliases?: string[];
}

export interface DivisionOption {
  code: number;
  name: string;
}

export const VIETNAM_PROVINCES: ProvinceOption[] = [
  { code: 79, name: "TP. Hồ Chí Minh", aliases: ["hcm", "tphcm", "sai gon", "sg"] },
  { code: 1, name: "TP. Hà Nội", aliases: ["hn", "ha noi"] },
  { code: 48, name: "TP. Đà Nẵng", aliases: ["dn", "da nang"] },
  { code: 31, name: "TP. Hải Phòng", aliases: ["hp", "hai phong"] },
  { code: 92, name: "TP. Cần Thơ", aliases: ["ct", "can tho"] },
  { code: 89, name: "An Giang" },
  { code: 77, name: "Bà Rịa - Vũng Tàu", aliases: ["brvt", "vung tau"] },
  { code: 24, name: "Bắc Giang" },
  { code: 6, name: "Bắc Kạn" },
  { code: 95, name: "Bạc Liêu" },
  { code: 27, name: "Bắc Ninh" },
  { code: 83, name: "Bến Tre" },
  { code: 52, name: "Bình Định" },
  { code: 74, name: "Bình Dương" },
  { code: 70, name: "Bình Phước" },
  { code: 60, name: "Bình Thuận" },
  { code: 96, name: "Cà Mau" },
  { code: 4, name: "Cao Bằng" },
  { code: 66, name: "Đắk Lắk" },
  { code: 67, name: "Đắk Nông" },
  { code: 11, name: "Điện Biên" },
  { code: 75, name: "Đồng Nai" },
  { code: 87, name: "Đồng Tháp" },
  { code: 64, name: "Gia Lai" },
  { code: 2, name: "Hà Giang" },
  { code: 35, name: "Hà Nam" },
  { code: 42, name: "Hà Tĩnh" },
  { code: 30, name: "Hải Dương" },
  { code: 93, name: "Hậu Giang" },
  { code: 17, name: "Hòa Bình" },
  { code: 33, name: "Hưng Yên" },
  { code: 56, name: "Khánh Hòa", aliases: ["nha trang"] },
  { code: 91, name: "Kiên Giang", aliases: ["phu quoc"] },
  { code: 62, name: "Kon Tum" },
  { code: 12, name: "Lai Châu" },
  { code: 68, name: "Lâm Đồng", aliases: ["da lat"] },
  { code: 20, name: "Lạng Sơn" },
  { code: 10, name: "Lào Cai", aliases: ["sapa"] },
  { code: 80, name: "Long An" },
  { code: 36, name: "Nam Định" },
  { code: 40, name: "Nghệ An" },
  { code: 37, name: "Ninh Bình" },
  { code: 58, name: "Ninh Thuận" },
  { code: 25, name: "Phú Thọ" },
  { code: 54, name: "Phú Yên" },
  { code: 44, name: "Quảng Bình" },
  { code: 49, name: "Quảng Nam", aliases: ["hoi an"] },
  { code: 51, name: "Quảng Ngãi" },
  { code: 22, name: "Quảng Ninh", aliases: ["ha long"] },
  { code: 45, name: "Quảng Trị" },
  { code: 94, name: "Sóc Trăng" },
  { code: 14, name: "Sơn La" },
  { code: 72, name: "Tây Ninh" },
  { code: 34, name: "Thái Bình" },
  { code: 19, name: "Thái Nguyên" },
  { code: 38, name: "Thanh Hóa" },
  { code: 46, name: "Thừa Thiên Huế", aliases: ["hue"] },
  { code: 82, name: "Tiền Giang" },
  { code: 84, name: "Trà Vinh" },
  { code: 8, name: "Tuyên Quang" },
  { code: 86, name: "Vĩnh Long" },
  { code: 26, name: "Vĩnh Phúc" },
  { code: 15, name: "Yên Bái" },
];

export function normalizeVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function findProvinceByName(name: string): ProvinceOption | undefined {
  const target = normalizeVietnamese(name).replace(/^(tinh|thanh pho|tp\.?)\s+/, "");
  if (!target) return undefined;
  return VIETNAM_PROVINCES.find((p) => {
    const clean = normalizeVietnamese(p.name).replace(/^(tinh|thanh pho|tp\.?)\s+/, "");
    return clean === target || normalizeVietnamese(p.name) === normalizeVietnamese(name);
  });
}

const districtsCache = new Map<number, DivisionOption[]>();
const wardsCache = new Map<number, DivisionOption[]>();

export async function fetchDistrictsByProvince(provinceCode: number): Promise<DivisionOption[]> {
  const cached = districtsCache.get(provinceCode);
  if (cached) return cached;
  try {
    const res = await fetch(`https://provinces.open-api.vn/api/p/${provinceCode}?depth=2`);
    if (!res.ok) return [];
    const data = (await res.json()) as { districts?: Array<{ code: number; name: string }> };
    const list = (data.districts ?? []).map((d) => ({ code: d.code, name: d.name }));
    districtsCache.set(provinceCode, list);
    return list;
  } catch {
    return [];
  }
}

export async function fetchWardsByDistrict(districtCode: number): Promise<DivisionOption[]> {
  const cached = wardsCache.get(districtCode);
  if (cached) return cached;
  try {
    const res = await fetch(`https://provinces.open-api.vn/api/d/${districtCode}?depth=2`);
    if (!res.ok) return [];
    const data = (await res.json()) as { wards?: Array<{ code: number; name: string }> };
    const list = (data.wards ?? []).map((w) => ({ code: w.code, name: w.name }));
    wardsCache.set(districtCode, list);
    return list;
  } catch {
    return [];
  }
}
