import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
type Product={name:string;slug:string;brand:string;category:string;images:string[]};
type Entry={slug:string;price_type:string;price:number;size:string|null;specs:Record<string,string>};
const source=process.argv[2]??"D:/rác/anh_shop/Đồng Hồ", assets=path.resolve("uploads/products/watch-import");
const estimated:RegExp[]=[/Ultra 4 49mm.*Dây Titan/i,/Watch GT 6(?! Pro)/i,/Watch GT7/i,/Watch X -/i,/Watch8 44mm/i,/Redmi Watch 6 Active/i,/Xiaomi Watch S5/i];
function slugify(v:string){return v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
function cleanName(v:string){return v.replace(/^Đồng hồ thông minh\s+/i,"").replace(/^Đồng hồ\s+/i,"").replace(/^Vòng đeo tay thông minh\s+/i,"").replace(/\s+Chính hãng Apple Việt Nam$/i,"").replace(/[\u2010-\u2015\u2212]/g,"-").replace(/\s+/g," ").trim();}
function brandFor(key:string){const k=key.toLowerCase();return k==="apple"?"Apple":k==="oppo"?"OPPO":k==="garmin"?"Garmin":k[0].toUpperCase()+k.slice(1);}
function details(name:string,raw:string,brand:string){
  const table:Array<[RegExp,number]>=[
    [/Apple Watch SE 3.*Size ML/i,6990000],[/Apple Watch SE 3/i,6490000],[/Apple Watch Series 11/i,10490000],[/Apple Watch Series 12/i,11490000],[/Apple Watch Ultra 4.*Ocean/i,23990000],[/Apple Watch Ultra 4/i,28990000],
    [/Forerunner 165/i,3990000],[/Forerunner 55/i,2690000],[/Forerunner 70/i,5750000],
    [/Watch Fit 5 Pro/i,4990000],[/Watch GT 6 Pro/i,6590000],[/Watch GT 6/i,3990000],[/Watch GT7/i,4990000],[/Huawei Band 11 Pro/i,1590000],
    [/OPPO Watch S/i,5490000],[/OPPO Watch X3/i,12990000],[/OPPO Watch X/i,7490000],
    [/Galaxy Fit 3/i,690000],[/Galaxy Watch Ultra 2025/i,12490000],[/Galaxy Watch Ultra2/i,17990000],[/Galaxy Watch8 44mm/i,7490000],[/Galaxy Watch8/i,7490000],[/Galaxy Watch9 40mm/i,9490000],
    [/Redmi Watch 6 Active/i,1190000],[/Xiaomi Watch S4/i,3490000],[/Xiaomi Watch S5/i,4690000],[/Mi Band 10 Pro/i,1990000],[/Mi Band 9 Active/i,630000],
  ];
  const match=table.find(([re])=>re.test(raw)); const price=match?.[1]??(brand==="Apple"?9990000:brand==="Samsung"?7490000:brand==="Garmin"?3990000:brand==="Xiaomi"?1990000:3990000);
  const size=raw.match(/\b(\d{2,3})\s*mm\b/i)?.[1];
  const isEstimate=!match||estimated.some(re=>re.test(raw));
  const specs:Record<string,string>={"Loại thiết bị":/band|fit 3/i.test(name)?"Vòng đeo tay thông minh":"Đồng hồ thông minh","Kích thước mặt":size?`${size} mm`:"Xác nhận theo phiên bản dây/vỏ","Kết nối":brand==="Apple"?"GPS (theo tên SKU); tương thích iPhone":"Bluetooth; tính năng GPS/eSIM tùy mẫu","Tính năng":/forerunner|garmin/i.test(name)?"Theo dõi chạy bộ, thể thao và sức khỏe":"Theo dõi sức khỏe, vận động và thông báo (tùy mẫu)","Tương thích":brand==="Apple"?"iPhone / watchOS":"Android và iOS tùy tính năng"};
  return {price,isEstimate,size:size?`${size} mm`:null,specs};
}
async function main(){
  await mkdir(assets,{recursive:true});const products:Product[]=[],catalog:Entry[]=[];
  for(const bd of (await readdir(source,{withFileTypes:true})).filter(e=>e.isDirectory())){
    const brand=brandFor(bd.name);
    for(const md of (await readdir(path.join(source,bd.name),{withFileTypes:true})).filter(e=>e.isDirectory())){
      const raw=md.name.replace(/[\u2010-\u2015\u2212]/g,"-").replace(/\s+/g," ").trim(),name=cleanName(raw),slug=slugify(name);
      if(products.some(p=>p.slug===slug))continue;
      const model=path.join(source,bd.name,md.name),files=(await readdir(model,{withFileTypes:true})).filter(e=>e.isFile()&&/\.(jpe?g|png|webp|avif)$/i.test(e.name)).sort((a,b)=>a.name.localeCompare(b.name,"en",{numeric:true}));
      if(!files.length)continue;
      const dir=path.join(assets,slugify(brand),slug);await mkdir(dir,{recursive:true});const images:string[]=[],hashes=new Set<string>();
      for(const file of files){if(images.length>=5)break;const bytes=await readFile(path.join(model,file.name)),hash=createHash("sha256").update(bytes).digest("hex");if(hashes.has(hash))continue;hashes.add(hash);const filename=`${String(images.length+1).padStart(2,"0")}${path.extname(file.name).toLowerCase()}`;await copyFile(path.join(model,file.name),path.join(dir,filename));images.push(`/uploads/products/watch-import/${slugify(brand)}/${slug}/${filename}`);}
      products.push({name,slug,brand,category:"Đồng hồ",images});const info=details(name,raw,brand);
      catalog.push({slug,price_type:info.isEstimate?"Giá ước tính tham khảo; cần kiểm tra đúng phiên bản/dây và chỉnh trong Admin":"Giá tham khảo bán lẻ; cần rà soát khi cập nhật",price:info.price,size:info.size,specs:info.specs});
    }
  }
  if(products.length!==28||catalog.length!==products.length)throw new Error(`Danh sách đồng hồ không khớp: ${products.length}`);
  await writeFile("database/watch-image-import-manifest.json",`${JSON.stringify(products,null,2)}\n`);await writeFile("database/watch-catalog-import.json",`${JSON.stringify(catalog,null,2)}\n`);
  console.log(JSON.stringify({products:products.length,images:products.reduce((n,p)=>n+p.images.length,0),brands:[...new Set(products.map(p=>p.brand))],estimated:catalog.filter(p=>p.price_type.startsWith("Giá ước tính")).length},null,2));
}
void main().catch(e=>{console.error(e instanceof Error?e.message:e);process.exitCode=1;});
