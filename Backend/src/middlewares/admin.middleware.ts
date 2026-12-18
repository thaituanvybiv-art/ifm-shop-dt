import sql from "../config/database";
import type { Request, Response, NextFunction } from "express";
import { pool } from "../config/database";
import { requireAuth } from "./auth.middleware";

export function requireRoles(...allowedRoles: string[]) {
  return function requireAllowedRole(req: Request, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    void (async () => {
      const request = pool.request().input("userId", sql.Int, req.auth!.userId);
      const roleParams = allowedRoles.map((role, index) => {
        request.input(`role${index}`, sql.VarChar(60), role);
        return `@role${index}`;
      });
      const result = await request.query(`
          SELECT u.Id, r.Code AS code
          FROM dbo.Users u
          INNER JOIN dbo.UserRoles ur ON ur.UserId = u.Id
          INNER JOIN dbo.Roles r ON r.Id = ur.RoleId
          WHERE u.Id = @userId AND u.Status = 'active' AND r.Code IN (${roleParams.join(",")})
        `);
      const currentRoles = result.recordset.map((row: { code: string }) => row.code);
      if (!currentRoles.length) {
        res.status(403).json({ success: false, data: null, message: "Tài khoản không có quyền thực hiện thao tác này." });
        return;
      }
      req.auth!.roles = currentRoles;
      next();
    })().catch(next);
  });
  };
}

export const requireAdmin = requireRoles("ADMIN");
