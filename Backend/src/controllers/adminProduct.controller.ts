import sql from "../config/database";
import type { Request, Response, NextFunction } from "express";
import { pool } from "../config/database";
import { HttpError } from "../services/product.service";
import {
  normalizeSpecificationsInput,
  parseSpecificationsJson,
  specsObjectToLegacyArray,
} from "../utils/productSpecs";

type VariantInput = {
  id?: number;
  sku?: string;
  label?: string;
  variant_name?: string;
  color?: string | null;
  ram?: string | null;
  storage?: string | null;
  size?: string | null;
  price?: number | string;
  stock?: number | string;
  stock_quantity?: number | string;
};

function positiveInteger(value: unknown, name: string, optional = false): number | null {
  if ((value === undefined || value === null || value === "") && optional) return null;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0 || number > 2147483647) throw new HttpError(400, `${name} không hợp lệ.`);
  return number;
}

function slugify(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function parseProduct(body: Record<string, unknown>) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const slugInput = typeof body.slug === "string" ? body.slug.trim() : "";
  const slug = slugify(slugInput || name);
  const description = typeof body.description === "string" ? body.description.trim() : null;
  const rawImages = Array.isArray(body.images) ? body.images : undefined;
  if (rawImages && rawImages.length > 8) throw new HttpError(400, "Mỗi sản phẩm chỉ được có tối đa 8 ảnh.");
  const images = rawImages?.map((value) => typeof value === "string" ? value.trim() : "").filter(Boolean) ?? [];
  if (images.some((value) => value.length > 1000)) throw new HttpError(400, "URL ảnh sản phẩm quá dài.");
  const requestedPrimary = typeof body.image_url === "string" ? body.image_url.trim() : "";
  const imageUrl = requestedPrimary || images[0] || null;
  const normalizedImages = images.length ? [...new Set(images)] : imageUrl ? [imageUrl] : [];
  if (imageUrl && !normalizedImages.includes(imageUrl)) normalizedImages.unshift(imageUrl);
  if (normalizedImages.length > 8) throw new HttpError(400, "Mỗi sản phẩm chỉ được có tối đa 8 ảnh.");
  const brandId = positiveInteger(body.brand_id, "Thương hiệu")!;
  const categoryId = positiveInteger(body.category_id, "Danh mục", true);
  const price = Number(body.price);
  const status = body.status === "inactive" ? "inactive" : "active";
  if (name.length < 2 || name.length > 200 || !slug || slug.length > 220) throw new HttpError(400, "Tên hoặc slug sản phẩm không hợp lệ.");
  if (!Number.isFinite(price) || price < 0) throw new HttpError(400, "Giá sản phẩm không hợp lệ.");
  if (imageUrl && imageUrl.length > 1000) throw new HttpError(400, "URL ảnh quá dài.");
  const variants = Array.isArray(body.variants) ? body.variants as VariantInput[] : [];
  // Đọc bảo hành (tháng) và thông số kỹ thuật JSON (hỗ trợ cả object mới và mảng cũ)
  const rawWarranty = body.warranty_months ?? body.warrantyMonths;
  const warrantyMonths =
    rawWarranty === undefined || rawWarranty === null || rawWarranty === ""
      ? 12
      : Number(rawWarranty);
  if (!Number.isSafeInteger(warrantyMonths) || warrantyMonths < 0 || warrantyMonths > 120) {
    throw new HttpError(400, "Thời gian bảo hành phải là số nguyên từ 0 đến 120 tháng.");
  }
  const specs = normalizeSpecificationsInput(body.specs !== undefined ? body.specs : body.specifications);
  return { name, slug, description, imageUrl, images: normalizedImages, brandId, categoryId, price, status, variants, warrantyMonths, specs };
}

function variantValues(variant: VariantInput, productId: number, index: number) {
  const variantName = String(variant.variant_name ?? variant.label ?? "").trim() || [variant.ram, variant.storage, variant.size, variant.color].filter(Boolean).join(" / ") || `Phiên bản ${index + 1}`;
  const price = Number(variant.price);
  const stock = Number(variant.stock_quantity ?? variant.stock ?? 0);
  const sku = String(variant.sku ?? "").trim() || `IFM-${productId}-${Date.now()}-${index + 1}`;
  if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(stock) || stock < 0) throw new HttpError(400, `Giá hoặc tồn kho của biến thể ${index + 1} không hợp lệ.`);
  return { id: variant.id ? Number(variant.id) : null, sku: sku.slice(0, 100), variantName: variantName.slice(0, 150), color: variant.color?.trim() || null, ram: variant.ram?.trim() || null, storage: variant.storage?.trim() || null, size: variant.size?.trim() || null, price, stock };
}

export async function adminListProducts(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await pool.request().query(`
      SELECT p.Id AS id, p.CategoryId AS category_id, c.Name AS category_name, c.Slug AS category_slug,
        p.BrandId AS brand_id, b.Name AS brand_name, b.Slug AS brand_slug, b.LogoUrl AS brand_logo_url,
        p.Name AS name, p.Slug AS slug, p.Description AS description,
        p.Specifications AS raw_specifications, COALESCE(p.WarrantyMonths, 12) AS warranty_months,
        COALESCE(v.MinPrice, p.Price) AS price, COALESCE(v.TotalStock, p.StockQuantity) AS stock_quantity,
        COALESCE(i.ImageUrl, p.ImageUrl) AS image_url, p.Status AS status,
        p.CreatedAt AS created_at, p.UpdatedAt AS updated_at
      FROM dbo.Products p
      LEFT JOIN dbo.Categories c ON c.Id = p.CategoryId
      LEFT JOIN dbo.Brands b ON b.Id = p.BrandId
      LEFT JOIN (SELECT ProductId,
                        MIN(CASE WHEN Status <> 'inactive' THEN Price END) AS MinPrice,
                        SUM(CASE WHEN Status <> 'inactive' THEN StockQuantity ELSE 0 END) AS TotalStock
                 FROM dbo.ProductVariants GROUP BY ProductId) v ON v.ProductId = p.Id
      LEFT JOIN dbo.ProductImages i ON i.Id = (
        SELECT image.Id FROM dbo.ProductImages image WHERE image.ProductId = p.Id
        ORDER BY image.IsPrimary DESC, image.SortOrder, image.Id LIMIT 1
      )
      ORDER BY p.CreatedAt DESC, p.Id DESC
    `);
    const rows = (result.recordset as Array<Record<string, unknown>>).map((row) => {
      const { raw_specifications, ...rest } = row;
      return {
        ...rest,
        warranty_months: Number(rest.warranty_months ?? 12),
        specs: parseSpecificationsJson(raw_specifications),
      };
    });
    res.json({ success: true, data: rows });
  } catch (error) { next(error); }
}

export async function adminGetProduct(req: Request, res: Response, next: NextFunction) {
  try {
    const id = positiveInteger(req.params.id, "Mã sản phẩm")!;
    const productResult = await pool.request().input("id", sql.Int, id).query(`
      SELECT p.Id AS id, p.CategoryId AS category_id, c.Name AS category_name, c.Slug AS category_slug,
        p.BrandId AS brand_id, b.Name AS brand_name, b.Slug AS brand_slug, b.LogoUrl AS brand_logo_url,
        p.Name AS name, p.Slug AS slug, p.Description AS description,
        p.Specifications AS raw_specifications, COALESCE(p.WarrantyMonths, 12) AS warranty_months,
        p.Price AS price, p.StockQuantity AS stock_quantity, p.ImageUrl AS image_url, p.Status AS status,
        p.CreatedAt AS created_at, p.UpdatedAt AS updated_at
      FROM dbo.Products p LEFT JOIN dbo.Categories c ON c.Id=p.CategoryId
      LEFT JOIN dbo.Brands b ON b.Id=p.BrandId WHERE p.Id=@id
    `);
    const product = productResult.recordset[0] as Record<string, unknown> | undefined;
    if (!product) throw new HttpError(404, "Không tìm thấy sản phẩm.");
    const [variants, images, specifications] = await Promise.all([
      pool.request().input("id", sql.Int, id).query(`SELECT Id AS id, SKU AS sku, VariantName AS variant_name, Color AS color, RAM AS ram, Storage AS storage, Size AS size, Price AS price, StockQuantity AS stock_quantity, Status AS status FROM dbo.ProductVariants WHERE ProductId=@id ORDER BY Id`),
      pool.request().input("id", sql.Int, id).query(`SELECT Id AS id, ImageUrl AS url, AltText AS alt_text, IsPrimary AS is_primary, SortOrder AS sort_order FROM dbo.ProductImages WHERE ProductId=@id ORDER BY CASE WHEN IsPrimary=1 THEN 0 ELSE 1 END, SortOrder, Id`),
      pool.request().input("id", sql.Int, id).query(`SELECT Id AS id, SpecGroup AS spec_group, SpecName AS spec_name, SpecValue AS spec_value, SortOrder AS sort_order FROM dbo.ProductSpecs WHERE ProductId=@id ORDER BY SortOrder, Id`),
    ]);
    const { raw_specifications, ...productRest } = product;
    const specsMap = parseSpecificationsJson(raw_specifications);
    const legacySpecs =
      specifications.recordset.length > 0
        ? specifications.recordset
        : specsObjectToLegacyArray(specsMap);
    res.json({
      success: true,
      data: {
        ...productRest,
        warranty_months: Number(productRest.warranty_months ?? 12),
        specs: specsMap,
        variants: variants.recordset,
        images: images.recordset,
        specifications: legacySpecs,
      },
    });
  } catch (error) { next(error); }
}

export async function adminCreateProduct(req: Request, res: Response, next: NextFunction) {
  const input = parseProduct(req.body ?? {});
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const specsJson = input.specs && Object.keys(input.specs).length > 0 ? JSON.stringify(input.specs) : null;
    const request = new sql.Request(transaction)
      .input("categoryId", sql.Int, input.categoryId).input("name", sql.NVarChar(200), input.name)
      .input("slug", sql.VarChar(220), input.slug).input("description", sql.NVarChar(sql.MAX), input.description)
      .input("specifications", sql.NVarChar(sql.MAX), specsJson).input("warrantyMonths", sql.Int, input.warrantyMonths)
      .input("price", sql.Decimal(14, 2), input.price).input("imageUrl", sql.NVarChar(1000), input.imageUrl)
      .input("status", sql.VarChar(20), input.status).input("brandId", sql.Int, input.brandId);
    const inserted = await request.query(`INSERT INTO dbo.Products (CategoryId, Name, Slug, Description, Specifications, WarrantyMonths, Price, StockQuantity, ImageUrl, Status, CreatedAt, UpdatedAt, BrandId) OUTPUT INSERTED.Id AS id VALUES (@categoryId,@name,@slug,@description,@specifications,@warrantyMonths,@price,0,@imageUrl,@status,SYSUTCDATETIME(),SYSUTCDATETIME(),@brandId)`);
    const productId = Number(inserted.recordset[0].id);
    // Đồng bộ thêm vào ProductSpecs để giữ tương thích ngược với các truy vấn cũ
    if (input.specs) {
      const entries = Object.entries(input.specs);
      for (const [index, [specName, specValue]] of entries.entries()) {
        await new sql.Request(transaction)
          .input("productId", sql.Int, productId)
          .input("specName", sql.NVarChar(150), specName)
          .input("specValue", sql.NVarChar(500), specValue)
          .input("sortOrder", sql.Int, index)
          .query(`INSERT INTO dbo.ProductSpecs (ProductId, SpecName, SpecValue, SortOrder) VALUES (@productId, @specName, @specValue, @sortOrder)`);
      }
    }
    for (const [index, item] of input.variants.entries()) {
      const variant = variantValues(item, productId, index);
      await new sql.Request(transaction).input("productId", sql.Int, productId).input("sku", sql.NVarChar(100), variant.sku)
        .input("variantName", sql.NVarChar(150), variant.variantName).input("color", sql.NVarChar(80), variant.color)
        .input("ram", sql.NVarChar(80), variant.ram).input("storage", sql.NVarChar(80), variant.storage)
        .input("size", sql.NVarChar(80), variant.size).input("price", sql.Decimal(18, 2), variant.price)
        .input("stock", sql.Int, variant.stock)
        .query(`INSERT INTO dbo.ProductVariants (ProductId,SKU,VariantName,Color,RAM,Storage,Size,Price,StockQuantity,Status,CreatedAt,UpdatedAt) VALUES (@productId,@sku,@variantName,@color,@ram,@storage,@size,@price,@stock,CASE WHEN @stock>0 THEN 'active' ELSE 'out_of_stock' END,SYSUTCDATETIME(),SYSUTCDATETIME())`);
    }
    for (const [index, url] of input.images.entries()) await new sql.Request(transaction).input("productId", sql.Int, productId).input("url", sql.NVarChar(1000), url).input("name", sql.NVarChar(250), input.name).input("isPrimary", sql.Bit, url === input.imageUrl).input("sortOrder", sql.Int, index)
      .query(`INSERT INTO dbo.ProductImages (ProductId,ImageUrl,AltText,IsPrimary,SortOrder,CreatedAt) VALUES (@productId,@url,@name,@isPrimary,@sortOrder,SYSUTCDATETIME())`);
    await new sql.Request(transaction).input("productId", sql.Int, productId).query(`UPDATE dbo.Products SET StockQuantity=COALESCE((SELECT SUM(StockQuantity) FROM dbo.ProductVariants WHERE ProductId=@productId AND Status<>'inactive'),0), UpdatedAt=SYSUTCDATETIME() WHERE Id=@productId`);
    await transaction.commit();
    res.status(201).json({ success: true, data: { id: productId } });
  } catch (error) {
    try { await transaction.rollback(); } catch { /* transaction may already be closed */ }
    next(error);
  }
}

export async function adminUpdateProduct(req: Request, res: Response, next: NextFunction) {
  const id = positiveInteger(req.params.id, "Mã sản phẩm")!;
  const input = parseProduct(req.body ?? {});
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const updateReq = new sql.Request(transaction).input("id", sql.Int, id).input("categoryId", sql.Int, input.categoryId)
      .input("name", sql.NVarChar(200), input.name).input("slug", sql.VarChar(220), input.slug)
      .input("description", sql.NVarChar(sql.MAX), input.description).input("warrantyMonths", sql.Int, input.warrantyMonths)
      .input("price", sql.Decimal(14, 2), input.price)
      .input("imageUrl", sql.NVarChar(1000), input.imageUrl).input("status", sql.VarChar(20), input.status).input("brandId", sql.Int, input.brandId);
    // Chỉ ghi đè Specifications khi client có gửi specs/specifications (tránh làm mất thông số khi form cũ chưa gửi)
    let specsUpdateSql = "";
    if (input.specs !== undefined) {
      const specsJson = Object.keys(input.specs).length > 0 ? JSON.stringify(input.specs) : null;
      updateReq.input("specifications", sql.NVarChar(sql.MAX), specsJson);
      specsUpdateSql = ",Specifications=@specifications";
    }
    const update = await updateReq.query(`UPDATE dbo.Products SET CategoryId=@categoryId,Name=@name,Slug=@slug,Description=@description,WarrantyMonths=@warrantyMonths${specsUpdateSql},Price=@price,ImageUrl=@imageUrl,Status=@status,BrandId=@brandId,UpdatedAt=SYSUTCDATETIME() WHERE Id=@id; SELECT @@ROWCOUNT AS affected;`);
    if (Number(update.recordset[0]?.affected) !== 1) throw new HttpError(404, "Không tìm thấy sản phẩm.");
    if (input.specs !== undefined) {
      await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.ProductSpecs WHERE ProductId=@id`);
      const entries = Object.entries(input.specs);
      for (const [index, [specName, specValue]] of entries.entries()) {
        await new sql.Request(transaction)
          .input("productId", sql.Int, id)
          .input("specName", sql.NVarChar(150), specName)
          .input("specValue", sql.NVarChar(500), specValue)
          .input("sortOrder", sql.Int, index)
          .query(`INSERT INTO dbo.ProductSpecs (ProductId, SpecName, SpecValue, SortOrder) VALUES (@productId, @specName, @specValue, @sortOrder)`);
      }
    }
    const keepIds: number[] = [];
    for (const [index, item] of input.variants.entries()) {
      const variant = variantValues(item, id, index);
      if (variant.id) {
        keepIds.push(variant.id);
        await new sql.Request(transaction).input("id", sql.Int, variant.id).input("productId", sql.Int, id).input("sku", sql.NVarChar(100), variant.sku)
          .input("variantName", sql.NVarChar(150), variant.variantName).input("color", sql.NVarChar(80), variant.color)
          .input("ram", sql.NVarChar(80), variant.ram).input("storage", sql.NVarChar(80), variant.storage).input("size", sql.NVarChar(80), variant.size)
          .input("price", sql.Decimal(18, 2), variant.price).input("stock", sql.Int, variant.stock)
          .query(`UPDATE dbo.ProductVariants SET SKU=@sku,VariantName=@variantName,Color=@color,RAM=@ram,Storage=@storage,Size=@size,Price=@price,StockQuantity=@stock,Status=CASE WHEN @stock>0 THEN 'active' ELSE 'out_of_stock' END,UpdatedAt=SYSUTCDATETIME() WHERE Id=@id AND ProductId=@productId`);
      } else {
        const added = await new sql.Request(transaction).input("productId", sql.Int, id).input("sku", sql.NVarChar(100), variant.sku)
          .input("variantName", sql.NVarChar(150), variant.variantName).input("color", sql.NVarChar(80), variant.color)
          .input("ram", sql.NVarChar(80), variant.ram).input("storage", sql.NVarChar(80), variant.storage).input("size", sql.NVarChar(80), variant.size)
          .input("price", sql.Decimal(18, 2), variant.price).input("stock", sql.Int, variant.stock)
          .query(`INSERT INTO dbo.ProductVariants (ProductId,SKU,VariantName,Color,RAM,Storage,Size,Price,StockQuantity,Status,CreatedAt,UpdatedAt) OUTPUT INSERTED.Id AS id VALUES (@productId,@sku,@variantName,@color,@ram,@storage,@size,@price,@stock,CASE WHEN @stock>0 THEN 'active' ELSE 'out_of_stock' END,SYSUTCDATETIME(),SYSUTCDATETIME())`);
        keepIds.push(Number(added.recordset[0].id));
      }
    }
    const keepCsv = keepIds.join(",");
    if (keepCsv) await new sql.Request(transaction).input("id", sql.Int, id).input("keepCsv", sql.VarChar(sql.MAX), keepCsv)
      .query(`UPDATE dbo.ProductVariants SET Status='inactive',UpdatedAt=SYSUTCDATETIME() WHERE ProductId=@id AND FIND_IN_SET(CAST(Id AS CHAR),@keepCsv)=0`);
    else await new sql.Request(transaction).input("id", sql.Int, id).query(`UPDATE dbo.ProductVariants SET Status='inactive',UpdatedAt=SYSUTCDATETIME() WHERE ProductId=@id`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.ProductImages WHERE ProductId=@id`);
    for (const [index, url] of input.images.entries()) await new sql.Request(transaction).input("id", sql.Int, id).input("url", sql.NVarChar(1000), url).input("name", sql.NVarChar(250), input.name).input("isPrimary", sql.Bit, url === input.imageUrl).input("sortOrder", sql.Int, index)
      .query(`INSERT INTO dbo.ProductImages (ProductId,ImageUrl,AltText,IsPrimary,SortOrder,CreatedAt) VALUES (@id,@url,@name,@isPrimary,@sortOrder,SYSUTCDATETIME())`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`UPDATE dbo.Products SET StockQuantity=COALESCE((SELECT SUM(StockQuantity) FROM dbo.ProductVariants WHERE ProductId=@id AND Status<>'inactive'),0),UpdatedAt=SYSUTCDATETIME() WHERE Id=@id`);
    await transaction.commit();
    res.json({ success: true, data: { id } });
  } catch (error) {
    try { await transaction.rollback(); } catch { /* already rolled back */ }
    next(error);
  }
}

export async function adminDeleteProduct(req: Request, res: Response, next: NextFunction) {
  const id = positiveInteger(req.params.id, "Mã sản phẩm")!;
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const existing = await new sql.Request(transaction)
      .input("id", sql.Int, id)
      .query(`SELECT Id AS id FROM dbo.Products WHERE Id=@id`);
    if (!existing.recordset[0]) throw new HttpError(404, "Không tìm thấy sản phẩm.");

    const orderRef = await new sql.Request(transaction)
      .input("id", sql.Int, id)
      .query(`SELECT COUNT(*) AS cnt FROM dbo.OrderItems WHERE ProductId=@id`);

    if (Number(orderRef.recordset[0]?.cnt ?? 0) > 0) {
      await new sql.Request(transaction)
        .input("id", sql.Int, id)
        .query(`UPDATE dbo.Products SET Status='inactive',UpdatedAt=SYSUTCDATETIME() WHERE Id=@id`);
      await new sql.Request(transaction)
        .input("id", sql.Int, id)
        .query(`UPDATE dbo.ProductVariants SET Status='inactive',UpdatedAt=SYSUTCDATETIME() WHERE ProductId=@id`);
      await transaction.commit();
      res.json({
        success: true,
        data: {
          id,
          deleted: false,
          message: "Sản phẩm đã có trong đơn hàng nên được chuyển sang trạng thái Ngừng bán.",
        },
      });
      return;
    }

    await new sql.Request(transaction)
      .input("id", sql.Int, id)
      .query(`DELETE ci FROM dbo.CartItems ci INNER JOIN dbo.ProductVariants pv ON pv.Id=ci.ProductVariantId WHERE pv.ProductId=@id`);
    await new sql.Request(transaction)
      .input("id", sql.Int, id)
      .query(`DELETE gi FROM dbo.GoodsReceiptItems gi INNER JOIN dbo.ProductVariants pv ON pv.Id=gi.ProductVariantId WHERE pv.ProductId=@id`);
    await new sql.Request(transaction)
      .input("id", sql.Int, id)
      .query(`DELETE it FROM dbo.InventoryTransactions it INNER JOIN dbo.ProductVariants pv ON pv.Id=it.ProductVariantId WHERE pv.ProductId=@id`);
    await new sql.Request(transaction)
      .input("id", sql.Int, id)
      .query(`DELETE si FROM dbo.StocktakeItems si INNER JOIN dbo.ProductVariants pv ON pv.Id=si.ProductVariantId WHERE pv.ProductId=@id`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.ProductComparisons WHERE ProductId=@id`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.ProductImages WHERE ProductId=@id`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.ProductSpecs WHERE ProductId=@id`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.Reviews WHERE ProductId=@id`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.WishlistItems WHERE ProductId=@id`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.ProductVariants WHERE ProductId=@id`);
    await new sql.Request(transaction).input("id", sql.Int, id).query(`DELETE FROM dbo.Products WHERE Id=@id`);

    await transaction.commit();
    res.json({ success: true, data: { id, deleted: true } });
  } catch (error) {
    try { await transaction.rollback(); } catch { /* transaction may already be closed */ }
    next(error);
  }
}
