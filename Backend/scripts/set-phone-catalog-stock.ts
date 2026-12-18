import { readFile } from "node:fs/promises";
import path from "node:path";
import sql from "mssql";
import { connectDatabase, pool } from "../src/config/database";

type CatalogProduct = { slug: string; name: string };

async function main() {
  const manifestPath = path.resolve(process.cwd(), "database/phone-image-import-manifest.json");
  const products = JSON.parse(await readFile(manifestPath, "utf8")) as CatalogProduct[];
  if (products.length !== 42) throw new Error("Danh sách sản phẩm nhập khẩu không đủ 42 mẫu.");

  await connectDatabase();
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const request = new sql.Request(transaction);
    const placeholders = products.map((product, index) => {
      const parameter = `slug${index}`;
      request.input(parameter, sql.VarChar(220), product.slug);
      return `@${parameter}`;
    }).join(",");

    const matched = await request.query(`SELECT COUNT(*) AS count FROM dbo.Products WHERE Slug IN (${placeholders})`);
    if (Number(matched.recordset[0]?.count) !== products.length) {
      throw new Error("Không tìm thấy đủ 42 sản phẩm đã nhập để cập nhật tồn kho.");
    }

    await request.query(`
      ;WITH RankedVariants AS (
        SELECT pv.Id, pv.ProductId,
          ROW_NUMBER() OVER (PARTITION BY pv.ProductId ORDER BY pv.Id) AS RowNumber
        FROM dbo.ProductVariants pv
        INNER JOIN dbo.Products p ON p.Id = pv.ProductId
        WHERE p.Slug IN (${placeholders})
      )
      UPDATE pv
      SET StockQuantity = CASE WHEN rv.RowNumber = 1 THEN 5 ELSE 0 END,
          Status = CASE WHEN rv.RowNumber = 1 THEN 'active' ELSE 'out_of_stock' END,
          UpdatedAt = SYSUTCDATETIME()
      FROM dbo.ProductVariants pv
      INNER JOIN RankedVariants rv ON rv.Id = pv.Id;

      UPDATE p
      SET StockQuantity = COALESCE(v.TotalStock, 0), UpdatedAt = SYSUTCDATETIME(),
          Description = REPLACE(p.Description,
            N'Tồn kho ban đầu để 0, cần cập nhật theo số lượng hàng thực tế.',
            N'Tồn kho khởi tạo là 5 chiếc cho mỗi mẫu, phân bổ vào phiên bản đầu tiên.')
      FROM dbo.Products p
      OUTER APPLY (
        SELECT SUM(pv.StockQuantity) AS TotalStock
        FROM dbo.ProductVariants pv
        WHERE pv.ProductId = p.Id AND pv.Status IN ('active','out_of_stock')
      ) v
      WHERE p.Slug IN (${placeholders});

      UPDATE ps
      SET SpecValue = N'5 chiếc tổng cho mẫu này; phân bổ vào phiên bản đầu tiên'
      FROM dbo.ProductSpecs ps
      INNER JOIN dbo.Products p ON p.Id = ps.ProductId
      WHERE p.Slug IN (${placeholders}) AND ps.SpecName = N'Tồn kho';
    `);

    const verified = await request.query(`
      SELECT COUNT(*) AS product_count,
        SUM(CASE WHEN p.StockQuantity = 5 THEN 1 ELSE 0 END) AS products_with_five,
        SUM(CASE WHEN v.TotalStock = 5 THEN 1 ELSE 0 END) AS variant_totals_with_five
      FROM dbo.Products p
      OUTER APPLY (
        SELECT SUM(pv.StockQuantity) AS TotalStock
        FROM dbo.ProductVariants pv
        WHERE pv.ProductId = p.Id AND pv.Status IN ('active','out_of_stock')
      ) v
      WHERE p.Slug IN (${placeholders});
    `);
    const summary = verified.recordset[0];
    if (Number(summary.product_count) !== 42 || Number(summary.products_with_five) !== 42 || Number(summary.variant_totals_with_five) !== 42) {
      throw new Error("Không xác minh được tồn kho 5 chiếc cho toàn bộ sản phẩm.");
    }

    await transaction.commit();
    console.log(JSON.stringify({ products: Number(summary.product_count), productsWithStockFive: Number(summary.products_with_five), totalPerProduct: 5 }, null, 2));
  } catch (error) {
    try { await transaction.rollback(); } catch { /* transaction may already be closed */ }
    throw error;
  } finally {
    await pool.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Không thể cập nhật tồn kho sản phẩm.");
  process.exitCode = 1;
});
