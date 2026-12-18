import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import sql from "../config/database";
import { pool } from "../config/database";
import { createAccessToken } from "../middlewares/auth.middleware";
import { HttpError } from "../services/product.service";

function scrypt(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, 64, (error, derivedKey) => {
      if (error) reject(error); else resolve(derivedKey as Buffer);
    });
  });
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, saltHex, hashHex] = stored.split("$");
  if (algorithm !== "scrypt" || !saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, "hex");
    const actual = await scrypt(password, Buffer.from(saltHex, "hex"));
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch { return false; }
}

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

async function getUserRoles(userId: number): Promise<string[]> {
  const result = await pool.request()
    .input("userId", sql.Int, userId)
    .query(`
      SELECT r.Code AS code
      FROM dbo.UserRoles ur
      INNER JOIN dbo.Roles r ON r.Id = ur.RoleId
      WHERE ur.UserId = @userId
    `);
  return result.recordset.map((row: { code: string }) => row.code);
}

function publicUser(row: { id: number; full_name: string; email: string; phone: string | null }, roles: string[]) {
  return { id: row.id, fullName: row.full_name, email: row.email, phone: row.phone, roles };
}

function ensureJwtConfigured(): void {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new HttpError(500, "Backend chưa cấu hình JWT_SECRET (tối thiểu 32 ký tự) trong Backend/.env.");
  }
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    ensureJwtConfigured();
    const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
    const email = normalizeEmail(req.body.email);
    const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : null;
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (fullName.length < 2 || fullName.length > 150) throw new HttpError(400, "Họ tên phải từ 2 đến 150 ký tự.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, "Email không hợp lệ.");
    if (password.length < 8 || password.length > 128) throw new HttpError(400, "Mật khẩu phải từ 8 đến 128 ký tự.");

    const existing = await pool.request().input("email", sql.NVarChar(254), email)
      .query("SELECT TOP (1) Id FROM dbo.Users WHERE Email = @email");
    if (existing.recordset.length) throw new HttpError(409, "Email này đã được đăng ký.");

    const passwordHash = await hashPassword(password);
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      const userResult = await new sql.Request(transaction)
        .input("fullName", sql.NVarChar(150), fullName)
        .input("email", sql.NVarChar(254), email)
        .input("phone", sql.NVarChar(30), phone || null)
        .input("passwordHash", sql.NVarChar(255), passwordHash)
        .query(`
          INSERT INTO dbo.Users (FullName, Email, Phone, PasswordHash, Status)
          OUTPUT INSERTED.Id AS id, INSERTED.FullName AS full_name,
                 INSERTED.Email AS email, INSERTED.Phone AS phone
          VALUES (@fullName, @email, @phone, @passwordHash, 'active')
        `);
      const user = userResult.recordset[0] as { id: number; full_name: string; email: string; phone: string | null };
      const roleResult = await new sql.Request(transaction)
        .input("code", sql.VarChar(60), "CUSTOMER")
        .query("SELECT TOP (1) Id FROM dbo.Roles WHERE Code = @code");
      if (!roleResult.recordset[0]) throw new Error("Role CUSTOMER chưa được khởi tạo. Hãy chạy script database trước.");
      await new sql.Request(transaction)
        .input("userId", sql.Int, user.id)
        .input("roleId", sql.Int, roleResult.recordset[0].Id)
        .query("INSERT INTO dbo.UserRoles (UserId, RoleId) VALUES (@userId, @roleId)");
      await transaction.commit();

      const roles = ["CUSTOMER"];
      const token = createAccessToken({ sub: user.id, email: user.email, roles });
      res.status(201).json({ success: true, data: { token, user: publicUser(user, roles) } });
    } catch (error) {
      try { await transaction.rollback(); } catch { /* transaction may already be closed */ }
      throw error;
    }
  } catch (error) { next(error); }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    ensureJwtConfigured();
    const email = normalizeEmail(req.body.email);
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (!email || !password) throw new HttpError(400, "Vui lòng nhập email và mật khẩu.");

    const result = await pool.request().input("email", sql.NVarChar(254), email).query(`
      SELECT TOP (1) Id AS id, FullName AS full_name, Email AS email,
             Phone AS phone, PasswordHash AS password_hash, Status AS status
      FROM dbo.Users WHERE Email = @email
    `);
    const row = result.recordset[0] as ({ id: number; full_name: string; email: string; phone: string | null; password_hash: string; status: string } | undefined);
    if (!row || !(await verifyPassword(password, row.password_hash))) throw new HttpError(401, "Email hoặc mật khẩu không chính xác.");
    if (row.status !== "active") throw new HttpError(403, "Tài khoản hiện không thể đăng nhập.");

    await pool.request().input("id", sql.Int, row.id).query("UPDATE dbo.Users SET LastLoginAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME() WHERE Id = @id");
    const roles = await getUserRoles(row.id);
    const token = createAccessToken({ sub: row.id, email: row.email, roles });
    res.json({ success: true, data: { token, user: publicUser(row, roles) } });
  } catch (error) { next(error); }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.auth) throw new HttpError(401, "Vui lòng đăng nhập.");
    const result = await pool.request().input("id", sql.Int, req.auth.userId).query(`
      SELECT Id AS id, FullName AS full_name, Email AS email, Phone AS phone, Status AS status
      FROM dbo.Users WHERE Id = @id
    `);
    const row = result.recordset[0] as ({ id: number; full_name: string; email: string; phone: string | null; status: string } | undefined);
    if (!row || row.status !== "active") throw new HttpError(401, "Tài khoản không còn hoạt động.");
    const roles = await getUserRoles(row.id);
    res.json({ success: true, data: publicUser(row, roles) });
  } catch (error) { next(error); }
}

export async function updateMe(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.auth) throw new HttpError(401, "Vui lòng đăng nhập.");
    const fullName = typeof req.body?.fullName === "string" ? req.body.fullName.trim() : "";
    const email = normalizeEmail(req.body?.email);
    const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
    if (fullName.length < 2 || fullName.length > 150) throw new HttpError(400, "Họ tên phải từ 2 đến 150 ký tự.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, "Email không hợp lệ.");
    if (phone && !/^[+\d][\d\s()-]{6,29}$/.test(phone)) throw new HttpError(400, "Số điện thoại không hợp lệ.");
    const duplicate = await pool.request().input("email", sql.NVarChar(254), email).input("id", sql.Int, req.auth.userId)
      .query("SELECT TOP (1) Id FROM dbo.Users WHERE Email=@email AND Id<>@id");
    if (duplicate.recordset.length) throw new HttpError(409, "Email này đã được sử dụng bởi tài khoản khác.");
    const result = await pool.request().input("id", sql.Int, req.auth.userId).input("name", sql.NVarChar(150), fullName).input("email", sql.NVarChar(254), email).input("phone", sql.NVarChar(30), phone || null)
      .query("UPDATE dbo.Users SET FullName=@name,Email=@email,Phone=@phone,UpdatedAt=SYSUTCDATETIME() OUTPUT INSERTED.Id AS id,INSERTED.FullName AS fullName,INSERTED.Email AS email,INSERTED.Phone AS phone WHERE Id=@id AND Status='active'");
    if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy tài khoản đang hoạt động.");
    const roles = await getUserRoles(req.auth.userId);
    res.json({ success: true, data: { ...result.recordset[0], roles }, message: "Đã cập nhật thông tin tài khoản." });
  } catch (error) { next(error); }
}
