import { readFile } from "node:fs/promises";
import path from "node:path";
import sql from "mssql";
import { connectDatabase, pool } from "../src/config/database";
type Product={name:string;slug:string;brand:string;category:string;images:string[]};
type Entry={slug:string;price_type:string;size:string;price:number;specs:Record<string,string>};
async function main(){
  const products=JSON.parse(await readFile(path.resolve("database/tv-image-import-manifest.json"),"utf8")) as Product[];
  const catalog=JSON.parse(await readFile(path.resolve("database/tv-catalog-import.json"),"utf8")) as Entry[], bySlug=new Map(catalog.map(p=>[p.slug,p]));
  if(products.length!==27||catalog.length!==products.length||products.some(p=>!bySlug.has(p.slug)||p.images.length<1||p.images.length>8)) throw new Error("Danh sách Tivi và dữ liệu cấu hình không khớp.");
  await connectDatabase(); const tx=new sql.Transaction(pool), added:string[]=[], skipped:string[]=[]; let imageCount=0,variantCount=0;
  try{
    await tx.begin();
    const result=await new sql.Request(tx).input("name",sql.NVarChar(100),"Tivi").input("slug",sql.VarChar(120),"tivi").query("SELECT TOP (1) Id AS id FROM dbo.Categories WHERE Slug=@slug OR Name=@name ORDER BY CASE WHEN Slug=@slug THEN 0 ELSE 1 END");
    let categoryId=Number(result.recordset[0]?.id);
    if(!categoryId){const created=await new sql.Request(tx).input("name",sql.NVarChar(100),"Tivi").input("slug",sql.VarChar(120),"tivi").query("INSERT INTO dbo.Categories (Name,Slug,CreatedAt) OUTPUT INSERTED.Id AS id VALUES (@name,@slug,SYSUTCDATETIME())");categoryId=Number(created.recordset[0].id);}
    for(const item of products){
      const entry=bySlug.get(item.slug)!;
      const exists=await new sql.Request(tx).input("slug",sql.VarChar(220),item.slug).query("SELECT TOP (1) Id AS id FROM dbo.Products WHERE Slug=@slug");
      if(exists.recordset.length){skipped.push(item.name);continue;}
      let brandResult=await new sql.Request(tx).input("name",sql.NVarChar(120),item.brand).query("SELECT TOP (1) Id AS id FROM dbo.Brands WHERE Name=@name");
      let brandId=Number(brandResult.recordset[0]?.id);
      if(!brandId){const brandSlug=item.brand.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");brandResult=await new sql.Request(tx).input("name",sql.NVarChar(120),item.brand).input("slug",sql.VarChar(150),brandSlug).query("INSERT INTO dbo.Brands (Name,Slug,Status,CreatedAt,UpdatedAt) OUTPUT INSERTED.Id AS id VALUES (@name,@slug,'active',SYSUTCDATETIME(),SYSUTCDATETIME())");brandId=Number(brandResult.recordset[0].id);}
      const description=`${item.name} của ${item.brand}. Giá tham khảo được nhập để bạn rà soát trong Admin. ${entry.price_type}. Thông số cần xác nhận theo đúng mã model trước khi công bố. Tồn kho khởi tạo 5 chiếc.`;
      const created=await new sql.Request(tx).input("categoryId",sql.Int,categoryId).input("brandId",sql.Int,brandId).input("name",sql.NVarChar(200),item.name).input("slug",sql.VarChar(220),item.slug).input("description",sql.NVarChar(sql.MAX),description).input("price",sql.Decimal(14,2),entry.price).input("image",sql.NVarChar(1000),item.images[0]).query("INSERT INTO dbo.Products (CategoryId,Name,Slug,Description,Price,StockQuantity,ImageUrl,Status,CreatedAt,UpdatedAt,BrandId) OUTPUT INSERTED.Id AS id VALUES (@categoryId,@name,@slug,@description,@price,5,@image,'active',SYSUTCDATETIME(),SYSUTCDATETIME(),@brandId)");
      const productId=Number(created.recordset[0].id);
      for(const [index,url] of item.images.entries()) await new sql.Request(tx).input("productId",sql.Int,productId).input("url",sql.NVarChar(1000),url).input("alt",sql.NVarChar(250),item.name).input("primary",sql.Bit,index===0).input("sort",sql.Int,index).query("INSERT INTO dbo.ProductImages (ProductId,ImageUrl,AltText,IsPrimary,SortOrder,CreatedAt) VALUES (@productId,@url,@alt,@primary,@sort,SYSUTCDATETIME())");
      imageCount+=item.images.length;
      const sku=`IFM-${item.slug.toUpperCase().slice(0,68)}-1`;
      await new sql.Request(tx).input("productId",sql.Int,productId).input("sku",sql.NVarChar(100),sku).input("variantName",sql.NVarChar(150),entry.size).input("size",sql.NVarChar(80),entry.size).input("price",sql.Decimal(18,2),entry.price).input("stock",sql.Int,5).query("INSERT INTO dbo.ProductVariants (ProductId,SKU,VariantName,Color,RAM,Storage,Size,Price,StockQuantity,Status,CreatedAt,UpdatedAt) VALUES (@productId,@sku,@variantName,NULL,NULL,NULL,@size,@price,@stock,'active',SYSUTCDATETIME(),SYSUTCDATETIME())");variantCount++;
      const specs=[...Object.entries(entry.specs),["Giá tham khảo",entry.price_type],["Tồn kho","5 chiếc"]];
      for(const [index,pair] of specs.entries()){const [specName,specValue]=pair;await new sql.Request(tx).input("productId",sql.Int,productId).input("group",sql.NVarChar(100),"Thông tin sản phẩm").input("name",sql.NVarChar(120),specName).input("value",sql.NVarChar(500),specValue).input("sort",sql.Int,index+1).query("INSERT INTO dbo.ProductSpecs (ProductId,SpecGroup,SpecName,SpecValue,SortOrder) VALUES (@productId,@group,@name,@value,@sort)");}
      added.push(item.name);
    }
    await tx.commit();console.log(JSON.stringify({added:added.length,skipped:skipped.length,imageCount,variantCount,skippedNames:skipped},null,2));
  }catch(error){try{await tx.rollback();}catch{/* Transaction may already be closed. */}throw error;}finally{await pool.close();}
}
void main().catch(error=>{console.error(error instanceof Error?error.message:"Không thể nhập danh mục Tivi.");process.exitCode=1;});
