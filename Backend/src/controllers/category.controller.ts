import type { Request, Response, NextFunction } from "express";
import { pool } from "../config/database";

export async function listCategories(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await pool.request().query(`
      SELECT Id AS id, Name AS name, Slug AS slug
      FROM dbo.Categories
      ORDER BY Name ASC
    `);
    res.json({ success: true, data: result.recordset });
  } catch (error) { next(error); }
}
