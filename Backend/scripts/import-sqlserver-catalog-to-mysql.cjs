const fs = require("node:fs");
const path = require("node:path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const mysql = require("mysql2/promise");

const exportPath = process.argv[2];
if (!exportPath) throw new Error("Usage: node scripts/import-sqlserver-catalog-to-mysql.cjs <catalog-export.json>");

function readExport(filePath) {
  const text = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "").replace(/[\r\n]/g, "");
  return JSON.parse(text);
}

function mysqlValue(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
    return value.replace("T", " ").replace(/Z$/, "");
  }
  return value;
}

async function insertRows(connection, table, columns, rows, mapRow = (row) => row, updateColumns = []) {
  const pageSize = 100;
  const rowTemplate = `(${columns.map(() => "?").join(",")})`;
  for (let offset = 0; offset < rows.length; offset += pageSize) {
    const page = rows.slice(offset, offset + pageSize).map(mapRow);
    const values = page.flatMap((row) => columns.map((column) => mysqlValue(row[column])));
    const updateClause = updateColumns.length
      ? ` ON DUPLICATE KEY UPDATE ${updateColumns.map((column) => `\`${column}\`=VALUES(\`${column}\`)`).join(",")}`
      : "";
    const sql = `INSERT INTO \`${table}\` (${columns.map((column) => `\`${column}\``).join(",")}) VALUES ${page.map(() => rowTemplate).join(",")}${updateClause}`;
    await connection.query(sql, values);
  }
}

async function main() {
  const data = readExport(exportPath);
  const expected = { Categories: data.categories.length, Brands: data.brands.length, Products: data.products.length, ProductVariants: data.variants.length, ProductImages: data.images.length, ProductSpecs: data.specs.length };
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    database: process.env.DB_DATABASE || "shop_dientu",
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    supportBigNumbers: true,
    bigNumberStrings: false,
  });

  try {
    const catalogTables = ["Categories", "Products", "ProductVariants", "ProductImages", "ProductSpecs"];
    for (const table of catalogTables) {
      const [rows] = await connection.query(`SELECT COUNT(*) AS count FROM \`${table}\``);
      if (Number(rows[0].count) !== 0) throw new Error(`${table} đã có dữ liệu; dừng để tránh ghi đè hoặc nhân đôi.`);
    }

    await connection.beginTransaction();
    await insertRows(connection, "Brands", ["Name", "Slug", "LogoUrl", "Description", "Status", "CreatedAt", "UpdatedAt"], data.brands, (row) => row, ["Name", "Slug", "LogoUrl", "Description", "Status", "UpdatedAt"]);
    const [brandRows] = await connection.query("SELECT Id, Slug FROM Brands");
    const targetBrandIds = new Map(brandRows.map((row) => [String(row.Slug).toLowerCase(), Number(row.Id)]));
    const sourceBrandSlugs = new Map(data.brands.map((brand) => [Number(brand.Id), String(brand.Slug).toLowerCase()]));
    const brandIdBySourceId = new Map();
    for (const [sourceId, slug] of sourceBrandSlugs) {
      const targetId = targetBrandIds.get(slug);
      if (!targetId) throw new Error(`Không tìm thấy thương hiệu có slug ${slug} sau khi nhập.`);
      brandIdBySourceId.set(sourceId, targetId);
    }

    await insertRows(connection, "Categories", ["Id", "Name", "Slug", "CreatedAt"], data.categories);
    const productRows = data.products.map((row) => {
      const targetBrandId = brandIdBySourceId.get(Number(row.BrandId));
      if (!targetBrandId) throw new Error(`Sản phẩm ${row.Id} đang tham chiếu thương hiệu chưa có.`);
      return { ...row, BrandId: targetBrandId };
    });
    await insertRows(connection, "Products", ["Id", "CategoryId", "BrandId", "Name", "Slug", "Description", "Price", "StockQuantity", "ImageUrl", "Status", "IsNew", "IsFeatured", "FeaturedSortOrder", "DiscountPercent", "DiscountStartsAt", "DiscountEndsAt", "CreatedAt", "UpdatedAt"], productRows);
    await insertRows(connection, "ProductVariants", ["Id", "ProductId", "SKU", "VariantName", "Color", "RAM", "Storage", "Size", "Price", "StockQuantity", "Status", "CreatedAt", "UpdatedAt"], data.variants);
    await insertRows(connection, "ProductImages", ["Id", "ProductId", "ImageUrl", "AltText", "IsPrimary", "SortOrder", "CreatedAt"], data.images);
    await insertRows(connection, "ProductSpecs", ["Id", "ProductId", "SpecGroup", "SpecName", "SpecValue", "SortOrder"], data.specs);

    for (const [table, count] of Object.entries(expected)) {
      const [rows] = await connection.query(`SELECT COUNT(*) AS count FROM \`${table}\``);
      if (Number(rows[0].count) !== count) throw new Error(`Kiểm tra sau nhập không khớp ở ${table}.`);
    }
    await connection.commit();
    for (const [table, count] of Object.entries(expected)) process.stdout.write(`${table}: ${count}\n`);
    process.stdout.write("Đã chuyển xong danh mục, thương hiệu, sản phẩm, phiên bản, ảnh và thông số.\n");
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  process.stderr.write(`Không thể chuyển catalog: ${error.message}\n`);
  process.exitCode = 1;
});
