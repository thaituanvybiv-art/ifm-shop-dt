import { Router } from "express";
import sql from "../config/database";
import { pool } from "../config/database";
import { listCategories } from "../controllers/category.controller";
import { requireAdmin } from "../middlewares/admin.middleware";
import { HttpError } from "../services/product.service";

const router = Router();
router.get("/", listCategories);

function toSlug(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

router.post("/", requireAdmin, async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const slug = typeof req.body?.slug === "string" && req.body.slug.trim() ? toSlug(req.body.slug) : toSlug(name);
    if (name.length < 2 || name.length > 100 || !slug || slug.length > 120) throw new HttpError(400, "Tên hoặc đường dẫn danh mục không hợp lệ.");
    const result = await pool.request().input("name", sql.NVarChar(100), name).input("slug", sql.VarChar(120), slug)
      .query(`INSERT INTO dbo.Categories (Name, Slug, CreatedAt) OUTPUT INSERTED.Id AS id, INSERTED.Name AS name, INSERTED.Slug AS slug VALUES (@name, @slug, SYSUTCDATETIME())`);
    res.status(201).json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

router.patch("/:id", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const slug = typeof req.body?.slug === "string" && req.body.slug.trim() ? toSlug(req.body.slug) : toSlug(name);
    if (!Number.isSafeInteger(id) || id <= 0 || name.length < 2 || name.length > 100 || !slug || slug.length > 120) throw new HttpError(400, "Thông tin danh mục không hợp lệ.");
    const result = await pool.request().input("id", sql.Int, id).input("name", sql.NVarChar(100), name).input("slug", sql.VarChar(120), slug)
      .query(`UPDATE dbo.Categories SET Name = @name, Slug = @slug OUTPUT INSERTED.Id AS id, INSERTED.Name AS name, INSERTED.Slug AS slug WHERE Id = @id`);
    if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy danh mục.");
    res.json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

router.delete("/:id", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã danh mục không hợp lệ.");
    const usage = await pool.request().input("id", sql.Int, id).query(`SELECT COUNT(*) AS product_count FROM dbo.Products WHERE CategoryId = @id`);
    if (Number(usage.recordset[0]?.product_count) > 0) throw new HttpError(409, "Danh mục đang có sản phẩm. Hãy chuyển sản phẩm sang danh mục khác trước khi xóa.");
    const result = await pool.request().input("id", sql.Int, id).query(`DELETE FROM dbo.Categories OUTPUT DELETED.Id AS id WHERE Id = @id`);
    if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy danh mục.");
    res.json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

export default router;
