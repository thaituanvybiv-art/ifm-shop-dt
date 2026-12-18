import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
type Product = { name: string; slug: string; brand: string; category: string; images: string[] };
type Entry = { slug: string; price_type: string; size: string; price: number; specs: Record<string,string> };
const source = process.argv[2] ?? "D:/rác/anh_shop/TV", assets = path.resolve("uploads/products/tv-import");
const prices: Record<string,number> = {
  "man-hinh-thong-minh-lg-stand-by-me-2-27-inch-2025":19990000,
  "smart-tivi-lg-nanocell-4k-55-inch-2024":9990000,
  "smart-tivi-lg-qned-4k-43-inch-2025":9190000,
  "smart-tivi-lg-qned-4k-65-inch-2026":16990000,
  "smart-tivi-lg-uhd-4k-65-inch-2025":14090000,
  "smart-tivi-lg-uhd-4k-65-inch-2026":14490000,
  "smart-tivi-samsung-neo-qled-4k-55-inch-2025":16390000,
  "smart-tivi-samsung-qled-4k-55-inch-2025":13990000,
  "smart-tivi-samsung-the-serif-qled-4k-65-inch-2024":19990000,
  "smart-tivi-samsung-uhd-4k-75-inch-2025":19990000,
  "smart-tivi-samsung-uhd-4k-98-inch-2024":39390000,
  "google-tivi-sony-4k-55-inch":16990000,
  "google-tivi-sony-4k-65-inch":21490000,
  "google-tivi-sony-mini-led-4k-65-inch-2024":37490000,
  "google-tivi-sony-mini-led-4k-65-inch-2025":40990000,
  "google-tivi-sony-mini-led-4k-85-inch-2024":109990000,
  "google-tivi-sony-uhd-4k-43-inch-2025":10990000,
  "google-tivi-sony-uhd-4k-55-inch-2025":13990000,
  "google-tivi-tcl-4k-55-inch-55p638":7990000,
  "google-tivi-tcl-qd-mini-led-4k-55-inch-2026":12990000,
  "google-tivi-tcl-qd-miniled-144hz-4k-75-inch-2025":35590000,
  "google-tivi-tcl-qled-4k-50-inch-2026":9990000,
  "google-tivi-tcl-uhd-4k-65-inch-2025":11490000,
  "google-tivi-xiaomi-s-mini-led-4k-55-inch-2026":14990000,
  "tivi-xiaomi-a-fhd-43-inch-2026":4990000,
  "tivi-xiaomi-a-pro-4k-43-inch-qled-2026":6990000,
  "xiaomi-smart-display-s-mini-led-55-inch-2025":11990000,
  "xiaomi-smart-display-s-mini-led-75-inch-2025":23990000,
};
const estimated = new Set([
  "smart-tivi-samsung-qled-4k-55-inch-2025", "smart-tivi-samsung-uhd-4k-75-inch-2025",
  "google-tivi-tcl-4k-55-inch-55p638", "google-tivi-tcl-qled-4k-50-inch-2026",
  "google-tivi-tcl-uhd-4k-65-inch-2025", "google-tivi-xiaomi-s-mini-led-4k-55-inch-2026",
  "tivi-xiaomi-a-fhd-43-inch-2026", "tivi-xiaomi-a-pro-4k-43-inch-qled-2026",
  "xiaomi-smart-display-s-mini-led-55-inch-2025", "xiaomi-smart-display-s-mini-led-75-inch-2025",
]);
function slugify(v:string){return v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
function screen(name:string){const m=name.match(/(\d{2,3}(?:\.\d)?)\s*(?:inch|inches)/i); return m?`${m[1]} inch`:"27 inch";}
async function main(){
  await mkdir(assets,{recursive:true}); const products:Product[]=[], catalog:Entry[]=[];
  for(const brandDir of (await readdir(source,{withFileTypes:true})).filter(e=>e.isDirectory())){
    const brand=brandDir.name.toLowerCase()==="lg"?"LG":brandDir.name.toLowerCase()==="tcl"?"TCL":brandDir.name[0].toUpperCase()+brandDir.name.slice(1).toLowerCase();
    for(const model of (await readdir(path.join(source,brandDir.name),{withFileTypes:true})).filter(e=>e.isDirectory())){
      if(/^new folder/i.test(model.name)) continue;
      const name=model.name.replace(/[\u2010-\u2015\u2212]/g,"-").trim(), slug=slugify(name);
      if(products.some(p=>p.slug===slug)) continue;
      const modelPath=path.join(source,brandDir.name,model.name);
      const files=(await readdir(modelPath,{withFileTypes:true})).filter(e=>e.isFile()&&/\.(jpe?g|png|webp|avif)$/i.test(e.name)).sort((a,b)=>a.name.localeCompare(b.name,"en",{numeric:true}));
      if(!files.length) continue;
      const dir=path.join(assets,slugify(brand),slug); await mkdir(dir,{recursive:true});
      const images:string[]=[], hashes=new Set<string>();
      for(const file of files){if(images.length>=5) break; const bytes=await readFile(path.join(modelPath,file.name)); const hash=createHash("sha256").update(bytes).digest("hex"); if(hashes.has(hash)) continue; hashes.add(hash); const filename=`${String(images.length+1).padStart(2,"0")}${path.extname(file.name).toLowerCase()}`; await copyFile(path.join(modelPath,file.name),path.join(dir,filename)); images.push(`/uploads/products/tv-import/${slugify(brand)}/${slug}/${filename}`);}
      products.push({name,slug,brand,category:"Tivi",images});
      const inch=screen(name), price=prices[slug]??(/qned/i.test(name)?16990000:/mini\s?led/i.test(name)?24990000:/qled/i.test(name)?11990000:/98\s*inch/i.test(name)?39990000:/75\s*inch/i.test(name)?19990000:/65\s*inch/i.test(name)?13990000:/55\s*inch/i.test(name)?9990000:6990000);
      const hasPrice=Object.hasOwn(prices,slug), resolution=/fhd/i.test(name)?"Full HD":"4K UHD (theo tên mẫu)";
      catalog.push({slug,price_type:estimated.has(slug)||!hasPrice?"Giá ước tính tham khảo; cần xác minh đúng mã model và chỉnh trong Admin":"Giá tham khảo theo danh sách bán lẻ; cần rà soát khi cập nhật",size:inch,price,specs:{"Kích thước màn hình":inch,"Độ phân giải":resolution,"Công nghệ hiển thị":/mini\s?led/i.test(name)?"Mini LED":/qned/i.test(name)?"QNED":/qled/i.test(name)?"QLED":/nanocell/i.test(name)?"NanoCell":/oled/i.test(name)?"OLED":"LED/LCD (theo dòng máy)","Hệ điều hành":brand==="Sony"||brand==="TCL"?"Google TV (theo tên sản phẩm)":"Smart TV (cần xác nhận phiên bản hệ điều hành)","Kết nối":/smart display|stand by me/i.test(name)?"Màn hình/Tivi thông minh":"Wi-Fi, HDMI (cần xác nhận theo model)"}});
    }
  }
  if(products.length!==27||catalog.length!==products.length) throw new Error(`Số lượng sản phẩm TV không khớp: ${products.length}`);
  await writeFile("database/tv-image-import-manifest.json",`${JSON.stringify(products,null,2)}\n`); await writeFile("database/tv-catalog-import.json",`${JSON.stringify(catalog,null,2)}\n`);
  console.log(JSON.stringify({products:products.length,images:products.reduce((n,p)=>n+p.images.length,0),brands:[...new Set(products.map(p=>p.brand))]},null,2));
}
void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1;});
