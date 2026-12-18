import { readFile } from "node:fs/promises";
import path from "node:path";
import sql from "mssql";
import { connectDatabase, pool } from "../src/config/database";

type ProductImages = { name: string; slug: string; brand: string; category: string; images: string[] };
type Config = { ram: string; storage: string; price: number };
type CatalogEntry = {
  slug: string;
  price_type: string;
  colors: string[];
  configs: Config[];
  specs: Record<string, string>;
};

async function main() {
  const manifestPath = path.resolve(process.cwd(), "database/phone-image-import-manifest.json");
  const dataPath = path.resolve(process.cwd(), "database/phone-catalog-import.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as ProductImages[];
  const catalog = JSON.parse(await readFile(dataPath, "utf8")) as CatalogEntry[];
  const catalogBySlug = new Map(catalog.map((item) => [item.slug, item]));

  if (manifest.length !== 42 || catalog.length !== manifest.length || manifest.some((item) => !catalogBySlug.has(item.slug))) {
    throw new Error("Danh sách sản phẩm và dữ liệu cấu hình không khớp.");
  }

  await connectDatabase();
  const transaction = new sql.Transaction(pool);
  const added: string[] = [];
  const skipped: string[] = [];
  let imageCount = 0;
  let variantCount = 0;

  try {
    await transaction.begin();
    const categoryResult = await new sql.Request(transaction)
      .input("slug", sql.VarChar(120), "dien-thoai")
      .query("SELECT TOP (1) Id AS id FROM dbo.Categories WHERE Slug=@slug");
    let categoryId = Number(categoryResult.recordset[0]?.id);
    if (!categoryId) {
      const createdCategory = await new sql.Request(transaction)
        .input("name", sql.NVarChar(100), "Điện thoại")
        .input("slug", sql.VarChar(120), "dien-thoai")
        .query("INSERT INTO dbo.Categories (Name,Slug,CreatedAt) OUTPUT INSERTED.Id AS id VALUES (@name,@slug,SYSUTCDATETIME())");
      categoryId = Number(createdCategory.recordset[0].id);
    }

    for (const item of manifest) {
      const details = catalogBySlug.get(item.slug)!;
      const exists = await new sql.Request(transaction)
        .input("slug", sql.VarChar(220), item.slug)
        .query("SELECT TOP (1) Id AS id FROM dbo.Products WHERE Slug=@slug");
      if (exists.recordset.length) {
        skipped.push(item.name);
        continue;
      }

      let brandResult = await new sql.Request(transaction)
        .input("name", sql.NVarChar(120), item.brand)
        .query("SELECT TOP (1) Id AS id FROM dbo.Brands WHERE Name=@name");
      let brandId = Number(brandResult.recordset[0]?.id);
      if (!brandId) {
        const brandSlug = item.brand.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        brandResult = await new sql.Request(transaction)
          .input("name", sql.NVarChar(120), item.brand)
          .input("slug", sql.VarChar(150), brandSlug)
          .query("INSERT INTO dbo.Brands (Name,Slug,Status,CreatedAt,UpdatedAt) OUTPUT INSERTED.Id AS id VALUES (@name,@slug,'active',SYSUTCDATETIME(),SYSUTCDATETIME())");
        brandId = Number(brandResult.recordset[0].id);
      }

      const imageUrl = item.images[0] ?? null;
      const minPrice = Math.min(...details.configs.map((config) => config.price));
      const description = `${item.name} của ${item.brand}, có nhiều lựa chọn màu sắc và dung lượng. Giá đang hiển thị là giá tham khảo để bạn rà soát và chỉnh trong Admin. Tồn kho khởi tạo là 5 chiếc cho mỗi mẫu, phân bổ vào phiên bản đầu tiên.`;
      const productResult = await new sql.Request(transaction)
        .input("categoryId", sql.Int, categoryId)
        .input("brandId", sql.Int, brandId)
        .input("name", sql.NVarChar(200), item.name)
        .input("slug", sql.VarChar(220), item.slug)
        .input("description", sql.NVarChar(sql.MAX), description)
        .input("price", sql.Decimal(14, 2), minPrice)
        .input("imageUrl", sql.NVarChar(1000), imageUrl)
        .query("INSERT INTO dbo.Products (CategoryId,Name,Slug,Description,Price,StockQuantity,ImageUrl,Status,CreatedAt,UpdatedAt,BrandId) OUTPUT INSERTED.Id AS id VALUES (@categoryId,@name,@slug,@description,@price,5,@imageUrl,'active',SYSUTCDATETIME(),SYSUTCDATETIME(),@brandId)");
      const productId = Number(productResult.recordset[0].id);

      let sortOrder = 0;
      for (const url of item.images) {
        await new sql.Request(transaction)
          .input("productId", sql.Int, productId)
          .input("url", sql.NVarChar(1000), url)
          .input("alt", sql.NVarChar(250), item.name)
          .input("primary", sql.Bit, sortOrder === 0)
          .input("sortOrder", sql.Int, sortOrder)
          .query("INSERT INTO dbo.ProductImages (ProductId,ImageUrl,AltText,IsPrimary,SortOrder,CreatedAt) VALUES (@productId,@url,@alt,@primary,@sortOrder,SYSUTCDATETIME())");
        sortOrder += 1;
      }
      imageCount += item.images.length;

      let variantIndex = 0;
      for (const config of details.configs) {
        for (const color of details.colors) {
          const sku = `IFM-${item.slug.toUpperCase().slice(0, 68)}-${variantIndex + 1}`;
          const variantName = `${config.ram} / ${config.storage} / ${color}`;
          const stock = variantIndex === 0 ? 5 : 0;
          await new sql.Request(transaction)
            .input("productId", sql.Int, productId)
            .input("sku", sql.NVarChar(100), sku)
            .input("variantName", sql.NVarChar(150), variantName)
            .input("color", sql.NVarChar(80), color)
            .input("ram", sql.NVarChar(80), config.ram)
            .input("storage", sql.NVarChar(80), config.storage)
            .input("price", sql.Decimal(18, 2), config.price)
            .input("stock", sql.Int, stock)
            .query("INSERT INTO dbo.ProductVariants (ProductId,SKU,VariantName,Color,RAM,Storage,Size,Price,StockQuantity,Status,CreatedAt,UpdatedAt) VALUES (@productId,@sku,@variantName,@color,@ram,@storage,NULL,@price,@stock,CASE WHEN @stock>0 THEN 'active' ELSE 'out_of_stock' END,SYSUTCDATETIME(),SYSUTCDATETIME())");
          variantIndex += 1;
        }
      }
      variantCount += variantIndex;

      const specs = [
        ...Object.entries(details.specs),
        ["Tùy chọn màu", details.colors.join(", ")],
        ["Phiên bản", details.configs.map((config) => `${config.ram}/${config.storage}`).join(", ")],
        ["Giá", details.price_type],
        ["Tồn kho", "5 chiếc tổng cho mẫu này; phân bổ vào phiên bản đầu tiên"],
      ];
      for (const [index, [specName, specValue]] of specs.entries()) {
        await new sql.Request(transaction)
          .input("productId", sql.Int, productId)
          .input("group", sql.NVarChar(100), "Thông tin sản phẩm")
          .input("name", sql.NVarChar(120), specName)
          .input("value", sql.NVarChar(500), specValue)
          .input("sortOrder", sql.Int, index + 1)
          .query("INSERT INTO dbo.ProductSpecs (ProductId,SpecGroup,SpecName,SpecValue,SortOrder) VALUES (@productId,@group,@name,@value,@sortOrder)");
      }
      added.push(item.name);
    }

    await transaction.commit();
    console.log(JSON.stringify({ added: added.length, skipped: skipped.length, imageCount, variantCount, skippedNames: skipped }, null, 2));
  } catch (error) {
    try { await transaction.rollback(); } catch { /* transaction may already be closed */ }
    throw error;
  } finally {
    await pool.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Không thể nhập danh mục điện thoại.");
  process.exitCode = 1;
});
