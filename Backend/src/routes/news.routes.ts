import { Router } from "express";
import sql, { pool } from "../config/database";
import { HttpError } from "../services/product.service";

const router = Router();

interface NewsDbRow {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  source_name: string | null;
  source_url: string | null;
  image_url: string;
  read_minutes: number;
  is_featured: number | boolean;
  view_count: number;
  content_json: string;
  published_at: string | Date;
}

function parseContent(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item)).filter((item) => item.trim().length > 0);
    }
  } catch {
    // Fallback to newline split
  }
  return String(raw)
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function formatDateOnly(val: string | Date): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(val).slice(0, 10);
}

function mapNewsRow(row: NewsDbRow) {
  return {
    id: Number(row.id),
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    category: row.category,
    author: row.author,
    sourceName: row.source_name || null,
    sourceUrl: row.source_url || null,
    image: row.image_url,
    readMinutes: Number(row.read_minutes ?? 5),
    featured: Boolean(row.is_featured),
    viewCount: Number(row.view_count ?? 0),
    publishedAt: formatDateOnly(row.published_at),
    content: parseContent(row.content_json),
  };
}

// GET /api/news?q=...&category=...
router.get("/", async (req, res, next) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";

    const request = pool.request();
    const conditions: string[] = ["Status = 'published'"];

    if (category) {
      request.input("category", sql.NVarChar(80), category);
      conditions.push("Category = @category");
    }

    if (q) {
      request.input("q", sql.NVarChar(200), `%${q}%`);
      conditions.push("(Title LIKE @q OR Excerpt LIKE @q OR Category LIKE @q OR SourceName LIKE @q)");
    }

    const [articlesRes, categoriesRes, featuredRes] = await Promise.all([
      request.query(`
        SELECT Id AS id, Slug AS slug, Title AS title, Excerpt AS excerpt,
               Category AS category, Author AS author, SourceName AS source_name,
               SourceUrl AS source_url, ImageUrl AS image_url, ReadMinutes AS read_minutes,
               IsFeatured AS is_featured, ViewCount AS view_count,
               ContentJson AS content_json, PublishedAt AS published_at
        FROM NewsArticles
        WHERE ${conditions.join(" AND ")}
        ORDER BY PublishedAt DESC, Id DESC
      `),
      pool.request().query(`
        SELECT DISTINCT Category AS category
        FROM NewsArticles
        WHERE Status = 'published'
        ORDER BY Category ASC
      `),
      pool.request().query(`
        SELECT Id AS id, Slug AS slug, Title AS title, Excerpt AS excerpt,
               Category AS category, Author AS author, SourceName AS source_name,
               SourceUrl AS source_url, ImageUrl AS image_url, ReadMinutes AS read_minutes,
               IsFeatured AS is_featured, ViewCount AS view_count,
               ContentJson AS content_json, PublishedAt AS published_at
        FROM NewsArticles
        WHERE Status = 'published'
        ORDER BY IsFeatured DESC, PublishedAt DESC, Id DESC
        LIMIT 1
      `),
    ]);

    const articles = (articlesRes.recordset as NewsDbRow[]).map(mapNewsRow);
    const categories = (categoriesRes.recordset as Array<{ category: string }>).map((r) => r.category);
    const featuredRow = featuredRes.recordset[0] as NewsDbRow | undefined;

    res.json({
      success: true,
      data: {
        articles,
        categories,
        featured: featuredRow ? mapNewsRow(featuredRow) : null,
      },
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/news/:slug
router.get("/:slug", async (req, res, next) => {
  try {
    const slug = String(req.params.slug ?? "").trim();
    if (!slug) throw new HttpError(400, "Đường dẫn bài viết không hợp lệ.");

    const articleRes = await pool
      .request()
      .input("slug", sql.VarChar(200), slug)
      .query(`
        SELECT Id AS id, Slug AS slug, Title AS title, Excerpt AS excerpt,
               Category AS category, Author AS author, SourceName AS source_name,
               SourceUrl AS source_url, ImageUrl AS image_url, ReadMinutes AS read_minutes,
               IsFeatured AS is_featured, ViewCount AS view_count,
               ContentJson AS content_json, PublishedAt AS published_at
        FROM NewsArticles
        WHERE Slug = @slug AND Status = 'published'
        LIMIT 1
      `);

    const row = articleRes.recordset[0] as NewsDbRow | undefined;
    if (!row) throw new HttpError(404, "Bài viết không tồn tại hoặc đã được gỡ bỏ.");

    // Increment view count asynchronously
    await pool
      .request()
      .input("id", sql.BigInt, row.id)
      .query("UPDATE NewsArticles SET ViewCount = ViewCount + 1 WHERE Id = @id");

    const relatedRes = await pool
      .request()
      .input("id", sql.BigInt, row.id)
      .input("category", sql.NVarChar(80), row.category)
      .query(`
        SELECT Id AS id, Slug AS slug, Title AS title, Excerpt AS excerpt,
               Category AS category, Author AS author, SourceName AS source_name,
               SourceUrl AS source_url, ImageUrl AS image_url, ReadMinutes AS read_minutes,
               IsFeatured AS is_featured, ViewCount AS view_count,
               ContentJson AS content_json, PublishedAt AS published_at
        FROM NewsArticles
        WHERE Status = 'published' AND Id <> @id
        ORDER BY CASE WHEN Category = @category THEN 0 ELSE 1 END, PublishedAt DESC
        LIMIT 3
      `);

    const article = mapNewsRow({ ...row, view_count: Number(row.view_count ?? 0) + 1 });
    const related = (relatedRes.recordset as NewsDbRow[]).map(mapNewsRow);

    res.json({
      success: true,
      data: { article, related },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
