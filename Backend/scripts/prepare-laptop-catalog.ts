import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type Item = { name: string; slug: string; brand: string; category: string; images: string[] };
type Data = { slug: string; price_type: string; colors: string[]; configs: { ram: string; storage: string; price: number }[]; specs: Record<string, string> };
const source = process.argv[2] ?? "D:/rác/anh_shop/laptop";
const assetRoot = path.resolve("uploads/products/laptop-import");
const exactPrices: Record<string, number> = {
  "laptop-acer-aspire-go-15-ai-ag15-52p-52wt": 22990000, "laptop-acer-gaming-aspire-7-a715-59g-59rd": 25990000,
  "laptop-acer-gaming-nitro-propanel-anv15-52-50va": 29990000, "laptop-acer-gaming-nitro-v-15-anv15-41-r732": 29490000,
  "laptop-acer-predator-helios-neo-16s-phn16s-i51-98cx": 72990000, "laptop-acer-swift-air-14-sfa14-i31-55nr": 24990000,
  "laptop-acer-swift-go-sfg14-41-r251": 19990000, "laptop-asus-gaming-v16-v3607vj-rp071w": 25990000,
  "laptop-asus-gaming-v16-v3607vu-tk416w": 30990000, "laptop-asus-rog-strix-g16-g614ph-ts118w": 47990000,
  "laptop-asus-rog-zephyrus-g16-gu606ar-tb027w": 99990000, "laptop-asus-vivobook-s16-s5608qa-mb354w": 22990000,
  "laptop-dell-14-dc14250-dc4c5386w": 26990000, "laptop-dell-15-dc15250-71084746": 22490000,
  "laptop-dell-15-dc15255-x9ym42": 28590000, "laptop-hp-14-em0023au-d0bg7pa": 21290000,
  "laptop-hp-15-fd1289tu-c2cv8pa": 24690000, "laptop-hp-omnibook-5-ai-16-af1048tu-bz7q9pa": 25190000,
  "laptop-hp-omnibook-7-14-fr0033tu-c1mn2pa": 27990000, "laptop-hp-omnibook-x-flip-14-fk0092au-bz7p5pa": 30290000,
  "laptop-hp-victus-15-fa2451tx-d17wppa": 30490000, "laptop-lenovo-ideapad-slim-3-14iph11-83uq003nvn": 23690000,
  "laptop-lenovo-loq-15irh11e-83y9003vvn": 26990000, "laptop-lenovo-loq-15irh11e-83y9003yvn": 28990000,
  "laptop-lenovo-loq-15irx9-83dv01alvn": 36890000, "macbook-air-m5-13-inch-2026": 32990000,
  "macbook-air-m5-15-inch-2026": 42990000, "macbook-neo-13-inch-a18-pro-2026": 18790000,
  "macbook-pro-m5-pro-14-inch-2026": 69990000, "macbook-pro-m5-pro-16-inch-2026": 89990000,
  "apple-macbook-air-m2-2024": 24990000,
};
function slugify(v: string) { return v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function estimate(name: string, slug: string) {
  if (exactPrices[slug]) return exactPrices[slug];
  if (/predator helios neo/i.test(name)) return 52990000;
  if (/predator/i.test(name)) return 64990000;
  if (/rog strix|legion 5/i.test(name)) return 47990000;
  if (/zephyrus/i.test(name)) return 99990000;
  if (/gaming|tuf|loq/i.test(name)) return /loq|tuf/i.test(name) ? 28990000 : 31990000;
  if (/xps|zenbook|omnibook x|thinkbook/i.test(name)) return 32990000;
  if (/macbook pro/i.test(name)) return 69990000;
  if (/macbook air m5 15/i.test(name)) return 42990000;
  if (/macbook air m5/i.test(name)) return 32990000;
  if (/macbook neo/i.test(name)) return 18790000;
  if (/vivobook s16/i.test(name)) return 22990000;
  if (/vivobook go|14-em|aspire go|ideapad|thinkbook/i.test(name)) return 19990000;
  return /inspiron|essential|vivobook|dc15250|dc15255/i.test(name) ? 22990000 : 24990000;
}
function size(name: string) { return /16/i.test(name) ? "16 inch" : /15/i.test(name) ? "15.6 inch" : /14/i.test(name) ? "14 inch" : /13/i.test(name) ? "13 inch" : "Theo SKU"; }
async function main() {
  await mkdir(assetRoot, { recursive: true });
  const products: Item[] = [], catalog: Data[] = [];
  const top = await readdir(source, { withFileTypes: true });
  for (const brandDir of top.filter(x => x.isDirectory())) {
    const key = brandDir.name.toLowerCase();
    const brand = key === "macbook" ? "Apple" : key === "hp" ? "HP" : key[0].toUpperCase() + key.slice(1);
    const models = await readdir(path.join(source, brandDir.name), { withFileTypes: true });
    for (const model of models.filter(x => x.isDirectory())) {
      if (/^new folder/i.test(model.name) || /\s-\sCopy$/i.test(model.name)) continue;
      const base = model.name.replace(/^Laptop\s+/i, "").replace(/[\u2010-\u2015\u2212]/g, "-").trim();
      const name = brand === "Apple" ? model.name.replace(/[\u2010-\u2015\u2212]/g, "-").trim() : `Laptop ${base}`;
      const slug = slugify(name);
      if (products.some(x => x.slug === slug)) continue;
      const files = (await readdir(path.join(source, brandDir.name, model.name), { withFileTypes: true }))
        .filter(x => x.isFile() && /\.(jpe?g|png|webp|avif)$/i.test(x.name))
        .sort((a,b) => a.name.localeCompare(b.name, "en", { numeric: true }));
      if (!files.length) continue;
      const folder = path.join(assetRoot, slugify(brand), slug);
      await mkdir(folder, { recursive: true });
      const images: string[] = [], hashes = new Set<string>();
      for (const f of files) {
        if (images.length >= 5) break;
        const from = path.join(source, brandDir.name, model.name, f.name), bytes = await readFile(from);
        const hash = createHash("sha256").update(bytes).digest("hex");
        if (hashes.has(hash)) continue;
        hashes.add(hash);
        const fileName = `${String(images.length + 1).padStart(2,"0")}${path.extname(f.name).toLowerCase()}`;
        await copyFile(from, path.join(folder, fileName));
        images.push(`/uploads/products/laptop-import/${slugify(brand)}/${slug}/${fileName}`);
      }
      products.push({ name, slug, brand, category: "Laptop", images });
      const price = estimate(name, slug);
      const ram = /neo 13/i.test(name) ? "8GB" : /macbook pro/i.test(name) ? "24GB" : "16GB";
      const storage = /neo 13/i.test(name) ? "256GB" : /macbook pro/i.test(name) ? "1TB" : /swift go/i.test(name) ? "1TB" : "512GB";
      const gaming = /gaming|rog|tuf|predator|nitro|victus|legion|loq/i.test(name);
      catalog.push({ slug, price_type: exactPrices[slug] ? "Giá tham khảo đối chiếu danh sách bán lẻ; cần rà soát khi cập nhật" : "Giá ước tính tham khảo; cần đối chiếu đúng SKU và chỉnh trong Admin", colors: brand === "Apple" ? ["Bạc", "Xám"] : gaming ? ["Đen", "Xám"] : ["Bạc", "Xám"], configs: [{ ram, storage, price }], specs: { "Kích thước màn hình": size(name), "RAM": ram, "Ổ cứng": `SSD ${storage} (cần xác nhận theo SKU)`, "Bộ xử lý": "Cần đối chiếu mã cấu hình cụ thể", "Đồ họa": gaming ? "Card rời theo SKU; cần xác nhận" : "Tích hợp hoặc rời tùy SKU", "Hệ điều hành": brand === "Apple" ? "macOS" : "Windows 11 (tham khảo)" } });
    }
  }
  if (products.length !== catalog.length || products.length === 0) throw new Error("Danh sách ảnh và thông tin không khớp.");
  await writeFile("database/laptop-image-import-manifest.json", `${JSON.stringify(products, null, 2)}\n`);
  await writeFile("database/laptop-catalog-import.json", `${JSON.stringify(catalog, null, 2)}\n`);
  console.log(JSON.stringify({ products: products.length, images: products.reduce((n,p) => n+p.images.length,0), brands: [...new Set(products.map(x => x.brand))] }, null, 2));
}
void main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
