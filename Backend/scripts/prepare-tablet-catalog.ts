import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type Product = { name: string; slug: string; brand: string; category: string; images: string[] };
type Entry = { slug: string; price_type: string; colors: string[]; configs: { ram: string; storage: string; price: number }[]; specs: Record<string, string> };
const source = process.argv[2] ?? "D:/rác/anh_shop/tablet";
const assets = path.resolve("uploads/products/tablet-import");
const prices: Record<string, number> = {
  "huawei-matepad-11-5-s-2026": 13990000, "huawei-matepad-12-x-12gb": 13990000,
  "huawei-matepad-papermatte-11-5-inch-2025": 9690000, "huawei-matepad-pro-12-2-2025": 22990000,
  "huawei-matepad-se-11-inch": 5490000, "ipad-a16-wifi-128gb-2025": 12090000,
  "ipad-air-11-inch-m4-wifi-128gb-2026-chinh-hang": 20590000, "ipad-mini-7-2024-wifi-128gb": 15990000,
  "ipad-pro-chip-m5-11-inch-wifi-256gb": 33990000, "ipad-pro-m4-11-inch-5g-256gb": 30990000,
  "lenovo-idea-tab-pro-gen-2-matte-edition": 16190000, "lenovo-legion-tab-gen-3": 12210000,
  "lenovo-legion-tab-gen-5": 20910000, "lenovo-yoga-tab-wifi": 16600000,
  "oppo-pad-5-8gb-256gb": 13810000, "oppo-pad-mini-wifi-8gb-256gb": 24990000,
  "oppo-pad-se-wifi-4gb-128gb": 7290000, "samsung-galaxy-tab-s10-fe": 13680000,
  "samsung-galaxy-tab-s10-lite": 8590000, "samsung-galaxy-tab-s10-plus": 19990000,
  "samsung-galaxy-tab-s11": 21490000, "samsung-galaxy-tab-s11-ultra": 28990000,
  "samsung-galaxy-tab-s12-plus": 29390000, "samsung-galaxy-tab-s12-ultra": 34390000,
  "samsung-galaxy-tab-s9": 13490000, "xiaomi-pad-8-pro": 14990000, "xiaomi-poco-pad-m1": 8290000,
  "xiaomi-poco-pad-x1": 9990000, "xiaomi-redmi-pad-2-9-7-inch": 3980000,
  "xiaomi-redmi-pad-2-pro-5g": 9780000, "xiaomi-redmi-pad-2-wifi": 6690000,
};
const memory: Record<string, { ram: string; storage: string }> = {
  "huawei-matepad-11-5-s-2026": { ram: "12GB", storage: "256GB" },
  "huawei-matepad-12-x-12gb": { ram: "12GB", storage: "256GB" },
  "huawei-matepad-papermatte-11-5-inch-2025": { ram: "8GB", storage: "256GB" },
  "huawei-matepad-pro-12-2-2025": { ram: "12GB", storage: "512GB" },
  "huawei-matepad-se-11-inch": { ram: "4GB", storage: "128GB" },
  "ipad-a16-wifi-128gb-2025": { ram: "6GB", storage: "128GB" },
  "ipad-air-11-inch-m3": { ram: "8GB", storage: "128GB" },
  "ipad-air-11-inch-m4-wifi-128gb-2026-chinh-hang": { ram: "12GB", storage: "128GB" },
  "ipad-mini-7-2024-wifi-128gb": { ram: "8GB", storage: "128GB" },
  "ipad-pro-chip-m5-11-inch": { ram: "12GB", storage: "256GB" },
  "ipad-pro-chip-m5-11-inch-wifi-256gb": { ram: "12GB", storage: "256GB" },
  "ipad-pro-m4-11-inch-5g-256gb": { ram: "8GB", storage: "256GB" },
  "lenovo-idea-tab-pro-gen-2-matte-edition": { ram: "8GB", storage: "256GB" },
  "lenovo-idea-tab-wifi-8gb": { ram: "8GB", storage: "128GB" },
  "lenovo-legion-tab-gen-3": { ram: "12GB", storage: "256GB" },
  "lenovo-legion-tab-gen-5": { ram: "12GB", storage: "256GB" },
  "lenovo-yoga-tab-wifi": { ram: "12GB", storage: "256GB" },
  "oppo-pad-5-8gb-256gb": { ram: "8GB", storage: "256GB" },
  "oppo-pad-mini-wifi-8gb-256gb": { ram: "8GB", storage: "256GB" },
  "oppo-pad-se-wifi-4gb-128gb": { ram: "4GB", storage: "128GB" },
  "samsung-galaxy-tab-s10-fe": { ram: "12GB", storage: "256GB" },
  "samsung-galaxy-tab-s10-lite": { ram: "6GB", storage: "128GB" },
  "samsung-galaxy-tab-s10-plus": { ram: "12GB", storage: "256GB" },
  "samsung-galaxy-tab-s11": { ram: "12GB", storage: "128GB" },
  "samsung-galaxy-tab-s11-ultra": { ram: "12GB", storage: "256GB" },
  "samsung-galaxy-tab-s12-plus": { ram: "12GB", storage: "256GB" },
  "samsung-galaxy-tab-s12-ultra": { ram: "12GB", storage: "256GB" },
  "samsung-galaxy-tab-s9": { ram: "8GB", storage: "128GB" },
  "xiaomi-pad-8-pro": { ram: "8GB", storage: "128GB" },
  "xiaomi-poco-pad-m1": { ram: "8GB", storage: "256GB" },
  "xiaomi-poco-pad-x1": { ram: "8GB", storage: "512GB" },
  "xiaomi-redmi-pad-2-9-7-inch": { ram: "4GB", storage: "64GB" },
  "xiaomi-redmi-pad-2-pro-5g": { ram: "6GB", storage: "128GB" },
  "xiaomi-redmi-pad-2-wifi": { ram: "6GB", storage: "128GB" },
};
function slug(v: string) { return v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function size(name: string) { const m = name.match(/(\d{1,2}(?:\.\d)?)\s*(?:inch|inches)/i); return m ? `${m[1]} inch` : /mini/i.test(name) ? "8.8 inch (tham khảo dòng Mini)" : "Kích thước theo mã phiên bản"; }
function colors(brand: string) { return brand === "Apple" ? ["Bạc", "Xám"] : brand === "Samsung" ? ["Xám", "Bạc"] : ["Xám", "Xanh"] as string[]; }
function configOf(id: string, price: number, sourceName: string) {
  const known = memory[id];
  const ram = known?.ram ?? `${sourceName.match(/\b(\d{1,2})\s*GB\b/i)?.[1] ?? "8"}GB`;
  const storage = known?.storage ?? `${sourceName.match(/(\d{2,4})\s*GB\b/i)?.[1] ?? "128"}GB`;
  const capacity = Number(storage.replace(/\D/g, ""));
  const secondStorage = capacity < 128 ? "128GB" : capacity < 256 ? "256GB" : capacity < 512 ? "512GB" : "1TB";
  const step = capacity < 128 ? 1400000 : capacity < 256 ? 2000000 : capacity < 512 ? 3000000 : 5000000;
  return [{ ram, storage, price }, { ram, storage: secondStorage, price: price + step }];
}
async function main() {
  await mkdir(assets, { recursive: true });
  const products: Product[] = [], catalog: Entry[] = [];
  const brands = await readdir(source, { withFileTypes: true });
  for (const brandDir of brands.filter(e => e.isDirectory())) {
    const key = brandDir.name.toLowerCase();
    const brand = key === "ipad" ? "Apple" : key === "oppo" ? "OPPO" : key[0].toUpperCase() + key.slice(1);
    for (const modelDir of (await readdir(path.join(source, brandDir.name), { withFileTypes: true })).filter(e => e.isDirectory())) {
      if (/^new folder/i.test(modelDir.name)) continue;
      const name = modelDir.name.replace(/[\u2010-\u2015\u2212]/g, "-").trim();
      const id = slug(name);
      if (products.some(p => p.slug === id)) continue;
      const modelPath = path.join(source, brandDir.name, modelDir.name);
      const files = (await readdir(modelPath, { withFileTypes: true })).filter(e => e.isFile() && /\.(jpe?g|png|webp|avif)$/i.test(e.name)).sort((a,b) => a.name.localeCompare(b.name, "en", { numeric: true }));
      if (!files.length) continue;
      const folder = path.join(assets, slug(brand), id);
      await mkdir(folder, { recursive: true });
      const images: string[] = [], unique = new Set<string>();
      for (const file of files) {
        if (images.length === 5) break;
        const bytes = await readFile(path.join(modelPath, file.name));
        const hash = createHash("sha256").update(bytes).digest("hex");
        if (unique.has(hash)) continue;
        unique.add(hash);
        const fileName = `${String(images.length + 1).padStart(2, "0")}${path.extname(file.name).toLowerCase()}`;
        await copyFile(path.join(modelPath, file.name), path.join(folder, fileName));
        images.push(`/uploads/products/tablet-import/${slug(brand)}/${id}/${fileName}`);
      }
      products.push({ name, slug: id, brand, category: "Tablet", images });
      const price = prices[id] ?? (/ipad air 11 inch m3/i.test(name) ? 17990000 : /ipad air/i.test(name) ? 22990000 : /ipad pro/i.test(name) ? 33990000 : /samsung galaxy tab s/i.test(name) ? 19990000 : /legion/i.test(name) ? 16990000 : /matepad/i.test(name) ? 10990000 : 8990000);
      const configs = configOf(id, price, name);
      const knownPrice = Object.hasOwn(prices, id);
      catalog.push({ slug: id, price_type: knownPrice ? "Giá tham khảo đối chiếu danh sách bán lẻ; cần rà soát khi cập nhật" : "Giá ước tính tham khảo; cần đối chiếu phiên bản và chỉnh trong Admin", colors: colors(brand), configs, specs: { "Kích thước màn hình": size(name), "RAM": configs[0].ram, "Bộ nhớ trong": configs.map(c => c.storage).join(", "), "Chipset": "Thông số theo từng phiên bản; vui lòng xác nhận đúng mã hàng", "Kết nối": /5g/i.test(name) ? "Wi-Fi / 5G (theo tên phiên bản)" : "Wi-Fi", "Hệ điều hành": brand === "Apple" ? "iPadOS" : brand === "Huawei" ? "HarmonyOS (tùy phiên bản)" : "Android (tùy phiên bản)" } });
    }
  }
  if (products.length !== 34 || catalog.length !== products.length) throw new Error(`Danh sách tablet không khớp: ${products.length}`);
  await writeFile("database/tablet-image-import-manifest.json", `${JSON.stringify(products, null, 2)}\n`);
  await writeFile("database/tablet-catalog-import.json", `${JSON.stringify(catalog, null, 2)}\n`);
  console.log(JSON.stringify({ products: products.length, images: products.reduce((n,p) => n + p.images.length, 0), brands: [...new Set(products.map(p => p.brand))] }, null, 2));
}
void main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
