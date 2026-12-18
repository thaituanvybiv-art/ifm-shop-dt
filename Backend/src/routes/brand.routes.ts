import { Router } from "express";
import sql from "../config/database";
import { pool } from "../config/database";
import { HttpError } from "../services/product.service";
import { requireAdmin } from "../middlewares/admin.middleware";

const router = Router();
function routeParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function toSlug(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

router.get("/", async (req, res, next) => {
  try {
    const keyword = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const request = pool.request();
    const conditions = ["b.Status = 'active'"];
    if (keyword) {
      conditions.push("(b.Name LIKE @search OR b.Slug LIKE @search)");
      request.input("search", sql.NVarChar(200), `%${keyword.slice(0, 180)}%`);
    }
    const result = await request.query(`
      SELECT b.Id AS id, b.Name AS name, b.Slug AS slug,
             b.LogoUrl AS logo_url, b.Description AS description,
             COUNT(p.Id) AS product_count
      FROM dbo.Brands b
      LEFT JOIN dbo.Products p ON p.BrandId = b.Id AND p.Status = 'active'
      WHERE ${conditions.join(" AND ")}
      GROUP BY b.Id, b.Name, b.Slug, b.LogoUrl, b.Description
      ORDER BY CASE WHEN b.Slug = 'chua-xac-dinh' THEN 1 ELSE 0 END, b.Name ASC
    `);
    res.json({ success: true, data: result.recordset });
  } catch (error) { next(error); }
});

router.get("/:identifier", async (req, res, next) => {
  try {
    const identifier = routeParam(req.params.identifier).trim();
    if (!identifier || identifier.length > 150) throw new HttpError(400, "Mã thương hiệu không hợp lệ.");
    const request = pool.request().input("slug", sql.VarChar(150), identifier);
    let condition = "b.Slug = @slug";
    if (/^\d+$/.test(identifier)) {
      const id = Number(identifier);
      if (Number.isSafeInteger(id) && id > 0 && id <= 2147483647) {
        request.input("brandId", sql.Int, id);
        condition = "(b.Slug = @slug OR b.Id = @brandId)";
      }
    }
    const result = await request.query(`
      SELECT b.Id AS id, b.Name AS name, b.Slug AS slug,
             b.LogoUrl AS logo_url, b.Description AS description,
             COUNT(p.Id) AS product_count
      FROM dbo.Brands b
      LEFT JOIN dbo.Products p ON p.BrandId = b.Id AND p.Status = 'active'
      WHERE b.Status = 'active' AND ${condition}
      GROUP BY b.Id, b.Name, b.Slug, b.LogoUrl, b.Description
    `);
    if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy thương hiệu.");
    res.json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const slug = typeof req.body?.slug === "string" && req.body.slug.trim() ? toSlug(req.body.slug) : toSlug(name);
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : null;
    const logoUrl = typeof req.body?.logo_url === "string" ? req.body.logo_url.trim() : null;
    if (name.length < 2 || name.length > 120 || !slug || slug.length > 150) throw new HttpError(400, "Tên hoặc đường dẫn thương hiệu không hợp lệ.");
    const result = await pool.request()
      .input("name", sql.NVarChar(120), name).input("slug", sql.VarChar(150), slug)
      .input("description", sql.NVarChar(500), description || null).input("logoUrl", sql.NVarChar(500), logoUrl || null)
      .query(`INSERT INTO dbo.Brands (Name, Slug, LogoUrl, Description, Status, CreatedAt, UpdatedAt) OUTPUT INSERTED.Id AS id, INSERTED.Name AS name, INSERTED.Slug AS slug, INSERTED.LogoUrl AS logo_url, INSERTED.Description AS description, INSERTED.Status AS status VALUES (@name, @slug, @logoUrl, @description, 'active', SYSUTCDATETIME(), SYSUTCDATETIME())`);
    res.status(201).json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

router.patch("/:id", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã thương hiệu không hợp lệ.");
    const current = await pool.request().input("id", sql.Int, id).query(`SELECT TOP (1) Name AS name, Slug AS slug, LogoUrl AS logo_url, Description AS description, Status AS status FROM dbo.Brands WHERE Id = @id`);
    if (!current.recordset[0]) throw new HttpError(404, "Không tìm thấy thương hiệu.");
    const old = current.recordset[0] as { name: string; slug: string; logo_url: string | null; description: string | null; status: string };
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : old.name;
    const slugInput = typeof req.body?.slug === "string" ? req.body.slug.trim() : old.slug;
    const slug = toSlug(slugInput || name);
    const description = typeof req.body?.description === "string" ? req.body.description.trim() || null : old.description;
    const logoUrl = typeof req.body?.logo_url === "string" ? req.body.logo_url.trim() || null : old.logo_url;
    const status = req.body?.status === "inactive" ? "inactive" : req.body?.status === "active" ? "active" : old.status;
    if (name.length < 2 || name.length > 120 || !slug || slug.length > 150) throw new HttpError(400, "Thông tin thương hiệu không hợp lệ.");
    const result = await pool.request().input("id", sql.Int, id).input("name", sql.NVarChar(120), name)
      .input("slug", sql.VarChar(150), slug).input("description", sql.NVarChar(500), description)
      .input("logoUrl", sql.NVarChar(500), logoUrl).input("status", sql.VarChar(20), status)
      .query(`UPDATE dbo.Brands SET Name=@name, Slug=@slug, Description=@description, LogoUrl=@logoUrl, Status=@status, UpdatedAt=SYSUTCDATETIME() OUTPUT INSERTED.Id AS id, INSERTED.Name AS name, INSERTED.Slug AS slug, INSERTED.LogoUrl AS logo_url, INSERTED.Description AS description, INSERTED.Status AS status WHERE Id=@id`);
    res.json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã thương hiệu không hợp lệ.");
    const result = await pool.request().input("id", sql.Int, id)
      .query(`UPDATE dbo.Brands SET Status='inactive', UpdatedAt=SYSUTCDATETIME() OUTPUT INSERTED.Id AS id WHERE Id=@id`);
    if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy thương hiệu.");
    res.json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

export default router;
