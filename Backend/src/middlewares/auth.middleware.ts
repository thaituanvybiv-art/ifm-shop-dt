import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

export interface TokenPayload {
  sub: number;
  email: string;
  roles: string[];
  exp: number;
}

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error("JWT_SECRET chưa được cấu hình hoặc quá ngắn. Hãy đặt chuỗi bí mật tối thiểu 32 ký tự trong Backend/.env.");
  return value;
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function createAccessToken(payload: Omit<TokenPayload, "exp">, ttlSeconds = 86400): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify({ ...payload, exp: now + ttlSeconds })).toString("base64url");
  const unsigned = `${header}.${body}`;
  return `${unsigned}.${sign(unsigned)}`;
}

export function verifyAccessToken(token: string): TokenPayload | null {
  try {
    const pieces = token.split(".");
    if (pieces.length !== 3) return null;
    const unsigned = `${pieces[0]}.${pieces[1]}`;
    const expected = Buffer.from(sign(unsigned));
    const actual = Buffer.from(pieces[2]);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    const payload = JSON.parse(Buffer.from(pieces[1], "base64url").toString("utf8")) as TokenPayload;
    if (!Number.isInteger(payload.sub) || payload.sub <= 0 || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    if (typeof payload.email !== "string" || !Array.isArray(payload.roles)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.header("authorization");
  if (!header) { next(); return; }
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) { res.status(401).json({ success: false, message: "Authorization không hợp lệ." }); return; }
  const payload = verifyAccessToken(match[1]);
  if (!payload) { res.status(401).json({ success: false, message: "Phiên đăng nhập hết hạn hoặc không hợp lệ." }); return; }
  req.auth = { userId: payload.sub, email: payload.email, roles: payload.roles };
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  optionalAuth(req, res, () => {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Vui lòng đăng nhập để tiếp tục." });
      return;
    }
    next();
  });
}
