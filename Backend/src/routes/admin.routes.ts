import { Router } from "express";
import sql from "../config/database";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { pool } from "../config/database";
import { requireAdmin, requireRoles } from "../middlewares/admin.middleware";
import { HttpError } from "../services/product.service";
import { adminCreateProduct, adminDeleteProduct, adminGetProduct, adminListProducts, adminUpdateProduct } from "../controllers/adminProduct.controller";

const router = Router();
const uploadDirectory = path.resolve(__dirname, "../../uploads/products");
const maxImageSize = 5 * 1024 * 1024;

function splitBuffer(source: Buffer, separator: Buffer): Buffer[] {
  const parts: Buffer[] = [];
  let start = 0;
  while (true) {
    const index = source.indexOf(separator, start);
    if (index < 0) break;
    parts.push(source.subarray(start, index));
    start = index + separator.length;
  }
  parts.push(source.subarray(start));
  return parts;
}

async function uploadProductImage(req: Request, res: Response, next: NextFunction) {
  try {
    const contentType = req.header("content-type") ?? "";
    const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
    if (!contentType.toLowerCase().startsWith("multipart/form-data") || !boundaryMatch) throw new HttpError(400, "Yêu cầu tải ảnh không hợp lệ.");
    const boundary = Buffer.from(`--${(boundaryMatch[1] ?? boundaryMatch[2]).trim()}`);
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of req) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += bytes.length;
      if (total > maxImageSize + 64 * 1024) throw new HttpError(413, "Ảnh vượt quá giới hạn 5 MB.");
      chunks.push(bytes);
    }
    const body = Buffer.concat(chunks);
    const parts = splitBuffer(body, boundary);
    let file: Buffer | null = null;
    let extension = "";
    for (const rawPart of parts) {
      let part = rawPart;
      if (part.subarray(0, 2).equals(Buffer.from("\r\n"))) part = part.subarray(2);
      if (part.subarray(-2).equals(Buffer.from("\r\n"))) part = part.subarray(0, -2);
      const headerEnd = part.indexOf(Buffer.from("\r\n\r\n"));
      if (headerEnd < 0) continue;
      const headers = part.subarray(0, headerEnd).toString("utf8");
      if (!/content-disposition:\s*form-data;[^\r\n]*name="image"/i.test(headers) || !/filename="[^"]+"/i.test(headers)) continue;
      const mime = /content-type:\s*([^\r\n]+)/i.exec(headers)?.[1]?.trim().toLowerCase();
      const data = part.subarray(headerEnd + 4);
      const isJpeg = mime === "image/jpeg" && data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
      const isPng = mime === "image/png" && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const isWebp = mime === "image/webp" && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
      const isAvif = mime === "image/avif" && data.toString("ascii", 4, 12).includes("ftypavif");
      if (isJpeg) extension = ".jpg";
      else if (isPng) extension = ".png";
      else if (isWebp) extension = ".webp";
      else if (isAvif) extension = ".avif";
      else throw new HttpError(415, "Chỉ nhận ảnh JPEG, PNG, WebP hoặc AVIF hợp lệ.");
      if (data.length > maxImageSize) throw new HttpError(413, "Ảnh vượt quá giới hạn 5 MB.");
      file = data;
      break;
    }
    if (!file || !extension) throw new HttpError(400, "Chưa chọn file ảnh.");
    await mkdir(uploadDirectory, { recursive: true });
    const filename = `${randomUUID()}${extension}`;
    await writeFile(path.join(uploadDirectory, filename), file, { flag: "wx" });
    res.status(201).json({ success: true, data: { image_url: `/uploads/products/${filename}` } });
  } catch (error) { next(error); }
}

router.post("/uploads/products", requireAdmin, uploadProductImage);
router.get("/categories", requireAdmin, async (_req, res, next) => {
  try {
    const result = await pool.request().query("SELECT c.Id AS id,c.Name AS name,c.Slug AS slug,COUNT(p.Id) AS product_count FROM dbo.Categories c LEFT JOIN dbo.Products p ON p.CategoryId=c.Id GROUP BY c.Id,c.Name,c.Slug ORDER BY c.Name");
    res.json({ success: true, data: result.recordset });
  } catch (error) { next(error); }
});
router.get("/brands", requireAdmin, async (_req, res, next) => {
  try {
    const result = await pool.request().query("SELECT b.Id AS id,b.Name AS name,b.Slug AS slug,b.LogoUrl AS logo_url,b.Description AS description,b.Status AS status,COUNT(p.Id) AS product_count,GROUP_CONCAT(DISTINCT c.Name SEPARATOR ', ') AS categories FROM dbo.Brands b LEFT JOIN dbo.Products p ON p.BrandId=b.Id LEFT JOIN dbo.Categories c ON c.Id=p.CategoryId GROUP BY b.Id,b.Name,b.Slug,b.LogoUrl,b.Description,b.Status ORDER BY b.Name");
    res.json({ success: true, data: result.recordset });
  } catch (error) { next(error); }
});
router.get("/products", requireRoles("ADMIN", "WAREHOUSE"), adminListProducts);
router.get("/products/:id", requireAdmin, adminGetProduct);
router.post("/products", requireAdmin, adminCreateProduct);
router.patch("/products/:id", requireAdmin, adminUpdateProduct);
router.delete("/products/:id", requireAdmin, adminDeleteProduct);

router.get("/homepage/products", requireAdmin, async (_req,res,next)=>{
  try {
    const result=await pool.request().query(`SELECT p.Id AS id,p.Name AS name,p.Slug AS slug,b.Name AS brand_name,c.Name AS category_name,p.IsNew AS is_new,p.IsFeatured AS is_featured,p.FeaturedSortOrder AS featured_sort_order,p.DiscountPercent AS discount_percent,p.DiscountStartsAt AS discount_starts_at,p.DiscountEndsAt AS discount_ends_at,COALESCE(v.MinPrice,p.Price) AS price,COALESCE(i.ImageUrl,p.ImageUrl) AS image_url FROM dbo.Products p LEFT JOIN dbo.Brands b ON b.Id=p.BrandId LEFT JOIN dbo.Categories c ON c.Id=p.CategoryId LEFT JOIN (SELECT ProductId,MIN(CASE WHEN Status<>'inactive' THEN Price END) AS MinPrice FROM dbo.ProductVariants GROUP BY ProductId) v ON v.ProductId=p.Id LEFT JOIN dbo.ProductImages i ON i.Id=(SELECT image.Id FROM dbo.ProductImages image WHERE image.ProductId=p.Id ORDER BY image.IsPrimary DESC,image.SortOrder,image.Id LIMIT 1) WHERE p.Status='active' ORDER BY p.CreatedAt DESC,p.Id DESC`);
    res.json({success:true,data:result.recordset});
  } catch(error){next(error);}
});
router.patch("/homepage/products/:id",requireAdmin,async(req,res,next)=>{
  try {
    const id=Number(req.params.id);const isNew=req.body?.is_new;const isFeatured=req.body?.is_featured;const sort=Number(req.body?.featured_sort_order??0);
    if(!Number.isSafeInteger(id)||id<=0||typeof isNew!=="boolean"||typeof isFeatured!=="boolean"||!Number.isSafeInteger(sort)||sort<0||sort>9999)throw new HttpError(400,"Thông tin hiển thị trang chủ không hợp lệ.");
    const rawPercent=req.body?.discount_percent;const percent=rawPercent===null||rawPercent===""||rawPercent===undefined?null:Number(rawPercent);
    let starts:Date|null=null;let ends:Date|null=null;
    if(percent!==null){starts=new Date(String(req.body?.discount_starts_at??""));ends=new Date(String(req.body?.discount_ends_at??""));if(!Number.isFinite(percent)||percent<=0||percent>=100||Number.isNaN(starts.getTime())||Number.isNaN(ends.getTime())||ends<=starts)throw new HttpError(400,"Mức giảm phải từ 0 đến dưới 100%, kèm thời gian bắt đầu và kết thúc hợp lệ.");}
    const result=await pool.request().input("id",sql.Int,id).input("isNew",sql.Bit,isNew).input("isFeatured",sql.Bit,isFeatured).input("sort",sql.Int,sort).input("percent",sql.Decimal(5,2),percent).input("starts",sql.DateTime2,starts).input("ends",sql.DateTime2,ends).query("UPDATE dbo.Products SET IsNew=@isNew,IsFeatured=@isFeatured,FeaturedSortOrder=@sort,DiscountPercent=@percent,DiscountStartsAt=@starts,DiscountEndsAt=@ends,UpdatedAt=SYSUTCDATETIME() OUTPUT INSERTED.Id AS id WHERE Id=@id");
    if(!result.recordset[0])throw new HttpError(404,"Không tìm thấy sản phẩm.");
    res.json({success:true,data:{id,is_new:isNew,is_featured:isFeatured,featured_sort_order:sort,discount_percent:percent,discount_starts_at:starts,discount_ends_at:ends}});
  }catch(error){next(error);}
});

router.get("/orders", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (_req, res, next) => {
  try {
    const result = await pool.request().query(`SELECT o.Id AS id,o.OrderNo AS order_no,o.UserId AS user_id,o.CustomerName AS customer_name,o.CustomerEmail AS customer_email,o.CustomerPhone AS customer_phone,o.GrandTotal AS total,o.Status AS status,o.PaymentStatus AS payment_status,(SELECT p.PaymentMethod FROM dbo.Payments p WHERE p.OrderId=o.Id ORDER BY p.Id DESC LIMIT 1) AS payment_method,o.CreatedAt AS created_at,COUNT(oi.Id) AS item_count FROM dbo.Orders o LEFT JOIN dbo.OrderItems oi ON oi.OrderId=o.Id GROUP BY o.Id,o.OrderNo,o.UserId,o.CustomerName,o.CustomerEmail,o.CustomerPhone,o.GrandTotal,o.Status,o.PaymentStatus,o.CreatedAt ORDER BY o.CreatedAt DESC`);
    res.json({ success: true, data: result.recordset });
  } catch (error) { next(error); }
});
router.get("/orders/:id", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã đơn hàng không hợp lệ.");
    const orderRes = await pool.request().input("id", sql.BigInt, id).query(`
      SELECT o.Id AS id, o.OrderNo AS order_no, o.UserId AS user_id, o.CustomerName AS customer_name,
             o.CustomerEmail AS customer_email, o.CustomerPhone AS customer_phone,
             o.ShippingAddressLine AS address_line, o.ShippingWard AS ward,
             o.ShippingDistrict AS district, o.ShippingProvince AS province,
             o.Subtotal AS subtotal, o.DiscountAmount AS discount_amount,
             o.ShippingFee AS shipping_fee, o.GrandTotal AS total,
             o.Status AS status, o.PaymentStatus AS payment_status,
             (SELECT p.PaymentMethod FROM dbo.Payments p WHERE p.OrderId = o.Id ORDER BY p.Id DESC LIMIT 1) AS payment_method,
             o.CustomerNote AS customer_note, o.CreatedAt AS created_at
      FROM dbo.Orders o WHERE o.Id = @id
    `);
    const order = orderRes.recordset[0];
    if (!order) throw new HttpError(404, "Không tìm thấy đơn hàng.");
    const itemsRes = await pool.request().input("id", sql.BigInt, id).query(`
      SELECT Id AS id, ProductId AS product_id, ProductVariantId AS variant_id,
             ProductName AS product_name, SKU AS sku,
             VariantDescription AS variant_description, ImageUrl AS image_url,
             Quantity AS quantity, UnitPrice AS unit_price, LineTotal AS line_total
      FROM dbo.OrderItems WHERE OrderId = @id ORDER BY Id
    `);
    const historyRes = await pool.request().input("id", sql.BigInt, id).query(`
      SELECT Id AS id, PreviousStatus AS previous_status, NewStatus AS new_status,
             Note AS note, CreatedAt AS created_at
      FROM dbo.OrderStatusHistory WHERE OrderId = @id ORDER BY CreatedAt DESC, Id DESC
    `);
    res.json({ success: true, data: { ...order, items: itemsRes.recordset, history: historyRes.recordset } });
  } catch (error) { next(error); }
});
router.patch("/orders/:id/status", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (req, res, next) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? "");
  const allowed = ["pending", "confirmed", "preparing", "shipping", "delivered", "cancelled", "returned", "return_requested"];
  if (!Number.isSafeInteger(id) || id <= 0 || !allowed.includes(status)) return next(new HttpError(400, "Mã đơn hoặc trạng thái không hợp lệ."));
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const current = await new sql.Request(transaction).input("id", sql.BigInt, id).query("SELECT Status AS status FROM dbo.Orders WITH (UPDLOCK,ROWLOCK) WHERE Id=@id");
    if (!current.recordset[0]) throw new HttpError(404, "Không tìm thấy đơn hàng.");
    const previous = String(current.recordset[0].status);
    const transitions: Record<string, string[]> = {
      pending: ["confirmed", "cancelled"], confirmed: ["preparing", "cancelled"],
      preparing: ["shipping", "cancelled"], shipping: ["delivered", "return_requested"],
      delivered: ["return_requested"], return_requested: ["returned"], cancelled: [], returned: [],
    };
    const roles = req.auth?.roles ?? [];
    if (roles.includes("WAREHOUSE") && !roles.includes("ADMIN") && !["preparing", "shipping"].includes(status)) throw new HttpError(403, "Nhân viên kho chỉ cập nhật trạng thái đóng gói và bàn giao.");
    if (!transitions[previous]?.includes(status)) throw new HttpError(409, "Không thể chuyển đơn sang trạng thái đã chọn.");
    if (previous !== status) {
      await new sql.Request(transaction).input("id", sql.BigInt, id).input("status", sql.VarChar(30), status).query("UPDATE dbo.Orders SET Status=@status,UpdatedAt=SYSUTCDATETIME() WHERE Id=@id");
      await new sql.Request(transaction).input("id", sql.BigInt, id).input("previous", sql.VarChar(30), previous).input("status", sql.VarChar(30), status).input("note", sql.NVarChar(500), `Cập nhật bởi ${roles.includes("WAREHOUSE") ? "nhân viên kho" : roles.includes("SALES") ? "nhân viên bán hàng" : "quản trị viên"}`).query("INSERT INTO dbo.OrderStatusHistory (OrderId,PreviousStatus,NewStatus,Note) VALUES (@id,@previous,@status,@note)");
      if (status === "cancelled" && previous !== "cancelled") {
        const lines = await new sql.Request(transaction).input("id", sql.BigInt, id).query("SELECT ProductVariantId AS variant_id,ProductId AS product_id,Quantity AS quantity FROM dbo.OrderItems WHERE OrderId=@id");
        for (const line of lines.recordset) {
          await new sql.Request(transaction).input("variantId", sql.Int, line.variant_id).input("quantity", sql.Int, line.quantity).query("UPDATE dbo.ProductVariants SET StockQuantity=StockQuantity+@quantity,Status='active',UpdatedAt=SYSUTCDATETIME() WHERE Id=@variantId");
          await new sql.Request(transaction).input("variantId", sql.Int, line.variant_id).input("productId", sql.Int, line.product_id).input("quantity", sql.Int, line.quantity).input("id", sql.BigInt, id).input("userId", sql.Int, req.auth!.userId).query("INSERT INTO dbo.InventoryTransactions (ProductVariantId,TransactionType,QuantityChange,ReferenceType,ReferenceId,CreatedByUserId,Note) VALUES (@variantId,'release',@quantity,'order',@id,@userId,N'Hoàn tồn khi hủy đơn')");
          await new sql.Request(transaction).input("productId", sql.Int, line.product_id).query("UPDATE dbo.Products SET StockQuantity=(SELECT COALESCE(SUM(StockQuantity),0) FROM dbo.ProductVariants WHERE ProductId=@productId AND Status<>'inactive'),UpdatedAt=SYSUTCDATETIME() WHERE Id=@productId");
        }
      }
    }
    await transaction.commit();
    res.json({ success: true, data: { id, status } });
  } catch (error) { try { await transaction.rollback(); } catch { /* transaction may already be closed */ } next(error); }
});
router.patch("/orders/:id/payment-status", requireRoles("ADMIN", "SALES"), async (req, res, next) => {
  const id = Number(req.params.id);
  const paymentStatus = String(req.body?.payment_status ?? "");
  const allowed = ["unpaid", "pending", "paid", "refunded", "failed"];
  if (!Number.isSafeInteger(id) || id <= 0 || !allowed.includes(paymentStatus)) {
    return next(new HttpError(400, "Mã đơn hoặc trạng thái thanh toán không hợp lệ."));
  }
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const current = await new sql.Request(transaction)
      .input("id", sql.BigInt, id)
      .query("SELECT Status AS status, PaymentStatus AS payment_status FROM dbo.Orders WITH (UPDLOCK,ROWLOCK) WHERE Id=@id");
    if (!current.recordset[0]) throw new HttpError(404, "Không tìm thấy đơn hàng.");
    await new sql.Request(transaction)
      .input("id", sql.BigInt, id)
      .input("paymentStatus", sql.VarChar(30), paymentStatus)
      .query("UPDATE dbo.Orders SET PaymentStatus=@paymentStatus, UpdatedAt=SYSUTCDATETIME() WHERE Id=@id");
    const paymentRowStatus = paymentStatus === "unpaid" ? "pending" : paymentStatus;
    await new sql.Request(transaction)
      .input("id", sql.BigInt, id)
      .input("paymentStatus", sql.VarChar(30), paymentRowStatus)
      .query(
        paymentRowStatus === "paid"
          ? "UPDATE dbo.Payments SET Status=@paymentStatus, PaidAt=SYSUTCDATETIME(), UpdatedAt=SYSUTCDATETIME() WHERE OrderId=@id"
          : "UPDATE dbo.Payments SET Status=@paymentStatus, UpdatedAt=SYSUTCDATETIME() WHERE OrderId=@id",
      );
    const statusLabel = paymentStatus === "paid" ? "Đã xác nhận thanh toán" : `Cập nhật thanh toán: ${paymentStatus}`;
    const orderStatus = String(current.recordset[0].status);
    await new sql.Request(transaction)
      .input("id", sql.BigInt, id)
      .input("status", sql.VarChar(30), orderStatus)
      .input("note", sql.NVarChar(500), statusLabel)
      .query("INSERT INTO dbo.OrderStatusHistory (OrderId,PreviousStatus,NewStatus,Note) VALUES (@id,@status,@status,@note)");
    await transaction.commit();
    res.json({ success: true, data: { id, payment_status: paymentStatus } });
  } catch (error) {
    try { await transaction.rollback(); } catch { /* transaction may already be closed */ }
    next(error);
  }
});

router.get("/users", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (_req, res, next) => {
  try {
    const result = await pool.request().query(`SELECT u.Id AS id,u.FullName AS name,u.Email AS email,u.Phone AS phone,u.Status AS status,u.CreatedAt AS created_at,(SELECT COUNT(*) FROM dbo.Orders o WHERE o.UserId=u.Id) AS order_count,(SELECT COALESCE(SUM(o.GrandTotal),0) FROM dbo.Orders o WHERE o.UserId=u.Id AND o.Status NOT IN ('cancelled','returned')) AS total_spent,GROUP_CONCAT(DISTINCT r.Name SEPARATOR ', ') AS roles,GROUP_CONCAT(DISTINCT r.Code SEPARATOR ',') AS role_codes FROM dbo.Users u LEFT JOIN dbo.UserRoles ur ON ur.UserId=u.Id LEFT JOIN dbo.Roles r ON r.Id=ur.RoleId GROUP BY u.Id,u.FullName,u.Email,u.Phone,u.Status,u.CreatedAt ORDER BY u.CreatedAt DESC`);
    res.json({ success: true, data: result.recordset });
  } catch (error) { next(error); }
});
router.get("/users/:id/orders", requireRoles("ADMIN", "SALES", "WAREHOUSE"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã người dùng không hợp lệ.");
    const userRes = await pool.request().input("id", sql.Int, id).query(`
      SELECT Id AS id, FullName AS name, Email AS email, Phone AS phone, Status AS status, CreatedAt AS created_at
      FROM dbo.Users WHERE Id = @id
    `);
    const customer = userRes.recordset[0];
    if (!customer) throw new HttpError(404, "Không tìm thấy người dùng.");

    const ordersRes = await pool.request().input("id", sql.Int, id).query(`
      SELECT Id AS id, OrderNo AS order_no, CustomerName AS customer_name, CustomerPhone AS customer_phone,
             ShippingAddressLine AS address_line, ShippingWard AS ward, ShippingDistrict AS district, ShippingProvince AS province,
             GrandTotal AS total, Status AS status, PaymentStatus AS payment_status, CustomerNote AS customer_note, CreatedAt AS created_at
      FROM dbo.Orders WHERE UserId = @id ORDER BY CreatedAt DESC, Id DESC
    `);
    const orderRows = ordersRes.recordset;

    const itemsByOrder = new Map<number, any[]>();
    if (orderRows.length > 0) {
      const itemsRes = await pool.request().input("id", sql.Int, id).query(`
        SELECT oi.OrderId AS order_id, oi.ProductId AS product_id, oi.ProductName AS product_name,
               oi.SKU AS sku, oi.VariantDescription AS variant_description, oi.ImageUrl AS image_url,
               oi.Quantity AS quantity, oi.UnitPrice AS unit_price, oi.LineTotal AS line_total
        FROM dbo.OrderItems oi
        INNER JOIN dbo.Orders o ON o.Id = oi.OrderId
        WHERE o.UserId = @id
        ORDER BY oi.Id
      `);
      for (const item of itemsRes.recordset) {
        const oid = Number(item.order_id);
        const list = itemsByOrder.get(oid) ?? [];
        list.push(item);
        itemsByOrder.set(oid, list);
      }
    }

    const orders = orderRows.map((o: any) => ({
      ...o,
      items: itemsByOrder.get(Number(o.id)) ?? [],
    }));

    const summary = {
      total_orders: orders.length,
      total_spent: orders
        .filter((o: any) => !["cancelled", "returned"].includes(o.status))
        .reduce((sum: number, o: any) => sum + Number(o.total ?? 0), 0),
      delivered_orders: orders.filter((o: any) => o.status === "delivered").length,
      pending_orders: orders.filter((o: any) => ["pending", "confirmed", "preparing", "shipping"].includes(o.status)).length,
      cancelled_orders: orders.filter((o: any) => ["cancelled", "returned", "return_requested"].includes(o.status)).length,
    };

    res.json({ success: true, data: { user: customer, summary, orders } });
  } catch (error) { next(error); }
});
router.patch("/users/:id/status", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id); const status = req.body?.status;
    if (!Number.isSafeInteger(id) || id <= 0 || !["active", "inactive", "locked"].includes(status)) throw new HttpError(400, "Mã hoặc trạng thái tài khoản không hợp lệ.");
    if (id === req.auth?.userId && status !== "active") throw new HttpError(409, "Bạn không thể tự khóa tài khoản đang sử dụng.");
    const result = await pool.request().input("id", sql.Int, id).input("status", sql.VarChar(20), status).query("UPDATE dbo.Users SET Status=@status,UpdatedAt=SYSUTCDATETIME() OUTPUT INSERTED.Id AS id,INSERTED.Status AS status WHERE Id=@id");
    if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy tài khoản.");
    res.json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});
router.patch("/users/:id/role", requireAdmin, async (req,res,next)=>{
  const id=Number(req.params.id),code=String(req.body?.role??"").toUpperCase();
  if(!Number.isSafeInteger(id)||id<=0||!["CUSTOMER","SALES","WAREHOUSE"].includes(code))return next(new HttpError(400,"Chọn vai trò khách hàng, nhân viên bán hàng hoặc nhân viên kho."));
  if(id===req.auth?.userId)return next(new HttpError(409,"Bạn không thể thay đổi vai trò tài khoản đang sử dụng."));
  const tx=new sql.Transaction(pool);
  try{
    await tx.begin();
    const target=await new sql.Request(tx).input("id",sql.Int,id).query("SELECT u.Id AS id,MAX(CASE WHEN r.Code='ADMIN' THEN 1 ELSE 0 END) AS is_admin FROM dbo.Users u LEFT JOIN dbo.UserRoles ur ON ur.UserId=u.Id LEFT JOIN dbo.Roles r ON r.Id=ur.RoleId WHERE u.Id=@id GROUP BY u.Id");
    if(!target.recordset[0])throw new HttpError(404,"Không tìm thấy tài khoản.");
    if(Number(target.recordset[0].is_admin)===1)throw new HttpError(409,"Không thể đổi vai trò quản trị viên tại màn hình người dùng.");
    const role=await new sql.Request(tx).input("code",sql.VarChar(60),code).query("SELECT TOP (1) Id AS id,Name AS name FROM dbo.Roles WHERE Code=@code");
    if(!role.recordset[0])throw new HttpError(409,"Vai trò chưa được khởi tạo trong cơ sở dữ liệu.");
    await new sql.Request(tx).input("id",sql.Int,id).query("DELETE FROM dbo.UserRoles WHERE UserId=@id");
    await new sql.Request(tx).input("id",sql.Int,id).input("roleId",sql.Int,role.recordset[0].id).query("INSERT INTO dbo.UserRoles(UserId,RoleId) VALUES(@id,@roleId)");
    await tx.commit();res.json({success:true,data:{id,role:role.recordset[0].name,role_code:code}});
  }catch(error){try{await tx.rollback()}catch{/* transaction may be closed */}next(error)}
});

router.get("/inventory", requireRoles("ADMIN", "WAREHOUSE"), async (_req, res, next) => {
  try {
    const result = await pool.request().query("SELECT pv.Id AS id,pv.SKU AS sku,pv.VariantName AS variant_name,pv.StockQuantity AS stock_quantity,p.Id AS product_id,p.Name AS product_name,b.Name AS brand_name,c.Name AS category_name,pv.Status AS status FROM dbo.ProductVariants pv INNER JOIN dbo.Products p ON p.Id=pv.ProductId LEFT JOIN dbo.Brands b ON b.Id=p.BrandId LEFT JOIN dbo.Categories c ON c.Id=p.CategoryId WHERE pv.Status<>'inactive' ORDER BY p.Name,pv.Id");
    res.json({ success: true, data: result.recordset });
  } catch (error) { next(error); }
});
router.get("/inventory/transactions",requireRoles("ADMIN","WAREHOUSE"),async(_req,res,next)=>{
  try{const result=await pool.request().query("SELECT TOP (500) t.Id AS id,t.TransactionType AS transaction_type,t.QuantityChange AS quantity_change,t.ReferenceType AS reference_type,t.ReferenceId AS reference_id,t.Note AS note,t.CreatedAt AS created_at,p.Id AS product_id,p.Name AS product_name,b.Name AS brand_name,pv.SKU AS sku,pv.VariantName AS variant_name,u.FullName AS created_by FROM dbo.InventoryTransactions t INNER JOIN dbo.ProductVariants pv ON pv.Id=t.ProductVariantId INNER JOIN dbo.Products p ON p.Id=pv.ProductId LEFT JOIN dbo.Brands b ON b.Id=p.BrandId LEFT JOIN dbo.Users u ON u.Id=t.CreatedByUserId ORDER BY t.CreatedAt DESC,t.Id DESC");res.json({success:true,data:result.recordset})}catch(error){next(error)}
});
router.post("/inventory/adjustments", requireRoles("ADMIN", "WAREHOUSE"), async (req, res, next) => {
  const variantId = Number(req.body?.variant_id); const delta = Number(req.body?.quantity_change); const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : "Điều chỉnh tồn kho";
  if (!Number.isSafeInteger(variantId) || variantId <= 0 || !Number.isSafeInteger(delta) || delta === 0) return next(new HttpError(400, "Biến thể hoặc số lượng điều chỉnh không hợp lệ."));
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const updated = await new sql.Request(transaction).input("id", sql.Int, variantId).input("delta", sql.Int, delta).query("UPDATE dbo.ProductVariants SET StockQuantity=StockQuantity+@delta,Status=CASE WHEN StockQuantity+@delta>0 THEN 'active' ELSE 'out_of_stock' END,UpdatedAt=SYSUTCDATETIME() OUTPUT INSERTED.ProductId AS product_id,INSERTED.StockQuantity AS stock_quantity WHERE Id=@id AND StockQuantity+@delta>=0");
    if (!updated.recordset[0]) throw new HttpError(409, "Không tìm thấy biến thể hoặc tồn kho không thể âm.");
    const productId = Number(updated.recordset[0].product_id);
    await new sql.Request(transaction).input("id", sql.Int, variantId).input("delta", sql.Int, delta).input("note", sql.NVarChar(500), note).query("INSERT INTO dbo.InventoryTransactions (ProductVariantId,TransactionType,QuantityChange,ReferenceType,Note) VALUES (@id,'adjustment',@delta,'manual',@note)");
    await new sql.Request(transaction).input("id", sql.Int, productId).query("UPDATE dbo.Products SET StockQuantity=(SELECT COALESCE(SUM(StockQuantity),0) FROM dbo.ProductVariants WHERE ProductId=@id AND Status<>'inactive'),UpdatedAt=SYSUTCDATETIME() WHERE Id=@id");
    await transaction.commit(); res.json({ success: true, data: { variant_id: variantId, stock_quantity: updated.recordset[0].stock_quantity } });
  } catch (error) { try { await transaction.rollback(); } catch { /* transaction may already be closed */ } next(error); }
});

router.get("/suppliers",requireRoles("ADMIN","WAREHOUSE"),async(_req,res,next)=>{try{const r=await pool.request().query("SELECT Id AS id,Name AS name,Code AS code FROM dbo.Suppliers WHERE Status='active' ORDER BY Name");res.json({success:true,data:r.recordset})}catch(error){next(error)}});
router.post("/suppliers",requireAdmin,async(req,res,next)=>{try{const name=typeof req.body?.name==="string"?req.body.name.trim():"",code=typeof req.body?.code==="string"?req.body.code.trim()||null:null;if(name.length<2||name.length>200)throw new HttpError(400,"Tên nhà cung cấp không hợp lệ.");const r=await pool.request().input("name",sql.NVarChar(200),name).input("code",sql.VarChar(50),code).query("INSERT INTO dbo.Suppliers (Name,Code,Status,CreatedAt,UpdatedAt) OUTPUT INSERTED.Id AS id,INSERTED.Name AS name,INSERTED.Code AS code VALUES (@name,@code,'active',SYSUTCDATETIME(),SYSUTCDATETIME())");res.status(201).json({success:true,data:r.recordset[0]})}catch(error){next(error)}});
router.get("/goods-receipts",requireRoles("ADMIN","WAREHOUSE"),async(_req,res,next)=>{try{const r=await pool.request().query("SELECT g.Id AS id,g.ReceiptNo AS receipt_no,s.Name AS supplier_name,g.Status AS status,g.TotalCost AS total_cost,g.Notes AS notes,g.CreatedAt AS created_at,g.ReceivedAt AS received_at,COUNT(i.Id) AS line_count FROM dbo.GoodsReceipts g INNER JOIN dbo.Suppliers s ON s.Id=g.SupplierId LEFT JOIN dbo.GoodsReceiptItems i ON i.GoodsReceiptId=g.Id GROUP BY g.Id,g.ReceiptNo,s.Name,g.Status,g.TotalCost,g.Notes,g.CreatedAt,g.ReceivedAt ORDER BY g.CreatedAt DESC");res.json({success:true,data:r.recordset})}catch(error){next(error)}});
router.post("/goods-receipts", requireRoles("ADMIN", "WAREHOUSE"), async (req, res, next) => {
  const supplierId = Number(req.body?.supplier_id);
  const variantId = Number(req.body?.variant_id);
  const quantity = Number(req.body?.quantity);
  const unitCost = Number(req.body?.unit_cost);
  if (!Number.isSafeInteger(supplierId) || supplierId <= 0 || !Number.isSafeInteger(variantId) || variantId <= 0 || !Number.isSafeInteger(quantity) || quantity <= 0 || !Number.isFinite(unitCost) || unitCost < 0) {
    return next(new HttpError(400, "Thông tin phiếu nhập không hợp lệ."));
  }

  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const supplier = await new sql.Request(transaction).input("id", sql.Int, supplierId).query("SELECT Id FROM dbo.Suppliers WHERE Id=@id AND Status='active'");
    if (!supplier.recordset[0]) throw new HttpError(404, "Không tìm thấy nhà cung cấp đang hoạt động.");
    const variant = await new sql.Request(transaction).input("id", sql.Int, variantId).query("SELECT Id FROM dbo.ProductVariants WHERE Id=@id AND Status<>'inactive'");
    if (!variant.recordset[0]) throw new HttpError(404, "Không tìm thấy biến thể sản phẩm.");

    const lineTotal = quantity * unitCost;
    if (!Number.isFinite(lineTotal) || lineTotal > 99999999999999) throw new HttpError(400, "Giá trị phiếu vượt giới hạn.");
    const receiptNo = `PN-${Date.now()}`;
    const notes = typeof req.body?.notes === "string" ? req.body.notes.slice(0, 1000) : null;
    const receipt = await new sql.Request(transaction)
      .input("no", sql.VarChar(40), receiptNo).input("supplierId", sql.Int, supplierId)
      .input("userId", sql.Int, req.auth!.userId).input("total", sql.Decimal(18, 2), lineTotal)
      .input("notes", sql.NVarChar(1000), notes)
      .query("INSERT INTO dbo.GoodsReceipts (ReceiptNo,SupplierId,ReceivedByUserId,Status,TotalCost,Notes,CreatedAt,UpdatedAt) OUTPUT INSERTED.Id AS id VALUES (@no,@supplierId,@userId,'draft',@total,@notes,SYSUTCDATETIME(),SYSUTCDATETIME())");
    const id = Number(receipt.recordset[0].id);
    await new sql.Request(transaction).input("receiptId", sql.BigInt, id).input("variantId", sql.Int, variantId)
      .input("quantity", sql.Int, quantity).input("unitCost", sql.Decimal(18, 2), unitCost)
      .input("lineTotal", sql.Decimal(18, 2), lineTotal)
      .query("INSERT INTO dbo.GoodsReceiptItems (GoodsReceiptId,ProductVariantId,Quantity,UnitCost,LineTotal,CreatedAt) VALUES (@receiptId,@variantId,@quantity,@unitCost,@lineTotal,SYSUTCDATETIME())");

    await transaction.commit();
    res.status(201).json({ success: true, data: { id, receipt_no: receiptNo } });
  } catch (error) {
    try { await transaction.rollback(); } catch { /* already closed */ }
    next(error);
  }
});
router.post("/goods-receipts/:id/post",requireRoles("ADMIN","WAREHOUSE"),async(req,res,next)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<=0)return next(new HttpError(400,"Mã phiếu nhập không hợp lệ."));const transaction=new sql.Transaction(pool);try{await transaction.begin();const receipt=await new sql.Request(transaction).input("id",sql.BigInt,id).query("SELECT Status AS status FROM dbo.GoodsReceipts WITH (UPDLOCK,ROWLOCK) WHERE Id=@id");if(!receipt.recordset[0])throw new HttpError(404,"Không tìm thấy phiếu nhập.");if(receipt.recordset[0].status!=="draft")throw new HttpError(409,"Phiếu không còn ở trạng thái bản nháp.");const items=await new sql.Request(transaction).input("id",sql.BigInt,id).query("SELECT i.ProductVariantId AS variant_id,pv.ProductId AS product_id,i.Quantity AS quantity FROM dbo.GoodsReceiptItems i INNER JOIN dbo.ProductVariants pv ON pv.Id=i.ProductVariantId WHERE i.GoodsReceiptId=@id");for(const i of items.recordset){await new sql.Request(transaction).input("variantId",sql.Int,i.variant_id).input("quantity",sql.Int,i.quantity).query("UPDATE dbo.ProductVariants SET StockQuantity=StockQuantity+@quantity,Status='active',UpdatedAt=SYSUTCDATETIME() WHERE Id=@variantId");await new sql.Request(transaction).input("variantId",sql.Int,i.variant_id).input("quantity",sql.Int,i.quantity).input("id",sql.BigInt,id).input("userId",sql.Int,req.auth!.userId).query("INSERT INTO dbo.InventoryTransactions (ProductVariantId,TransactionType,QuantityChange,ReferenceType,ReferenceId,CreatedByUserId,Note) VALUES (@variantId,'receipt',@quantity,'goods_receipt',@id,@userId,N'Nhập kho từ phiếu nhập')");await new sql.Request(transaction).input("productId",sql.Int,i.product_id).query("UPDATE dbo.Products SET StockQuantity=(SELECT COALESCE(SUM(StockQuantity),0) FROM dbo.ProductVariants WHERE ProductId=@productId AND Status<>'inactive'),UpdatedAt=SYSUTCDATETIME() WHERE Id=@productId")}await new sql.Request(transaction).input("id",sql.BigInt,id).query("UPDATE dbo.GoodsReceipts SET Status='posted',ReceivedAt=SYSUTCDATETIME(),UpdatedAt=SYSUTCDATETIME() WHERE Id=@id");await transaction.commit();res.json({success:true,data:{id,status:"posted"}})}catch(error){try{await transaction.rollback()}catch{/* already closed */}next(error)}});

router.get("/stocktakes", requireRoles("ADMIN","WAREHOUSE"), async (_req,res,next)=>{try{const rows=await pool.request().query("SELECT s.Id AS id,s.StocktakeNo AS stocktake_no,s.Status AS status,s.Notes AS notes,s.StartedAt AS started_at,COUNT(i.Id) AS item_count,COALESCE(SUM(i.SystemQuantity),0) AS system_total,COALESCE(SUM(i.CountedQuantity),0) AS counted_total FROM dbo.Stocktakes s LEFT JOIN dbo.StocktakeItems i ON i.StocktakeId=s.Id GROUP BY s.Id,s.StocktakeNo,s.Status,s.Notes,s.StartedAt ORDER BY s.StartedAt DESC");res.json({success:true,data:rows.recordset})}catch(error){next(error)}});
router.post("/stocktakes", requireRoles("ADMIN","WAREHOUSE"), async (req,res,next)=>{const transaction=new sql.Transaction(pool);try{await transaction.begin();const code=`KK-${Date.now()}`;const note=typeof req.body?.notes==="string"?req.body.notes.slice(0,500):null;const result=await new sql.Request(transaction).input("code",sql.VarChar(40),code).input("userId",sql.Int,req.auth!.userId).input("notes",sql.NVarChar(500),note).query("INSERT INTO dbo.Stocktakes (StocktakeNo,Status,CreatedByUserId,Notes,StartedAt) OUTPUT INSERTED.Id AS id VALUES (@code,'counting',@userId,@notes,SYSUTCDATETIME())");const id=Number(result.recordset[0].id);await new sql.Request(transaction).input("id",sql.BigInt,id).query("INSERT INTO dbo.StocktakeItems (StocktakeId,ProductVariantId,SystemQuantity,CountedQuantity) SELECT @id,Id,StockQuantity,NULL FROM dbo.ProductVariants WHERE Status<>'inactive'");await transaction.commit();res.status(201).json({success:true,data:{id,stocktake_no:code}})}catch(error){try{await transaction.rollback()}catch{/* already closed */}next(error)}});
router.get("/stocktakes/:id/items",requireRoles("ADMIN","WAREHOUSE"),async(req,res,next)=>{try{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<=0)throw new HttpError(400,"Mã kiểm kê không hợp lệ.");const result=await pool.request().input("id",sql.BigInt,id).query("SELECT i.Id AS id,i.ProductVariantId AS variant_id,p.Name AS product_name,pv.VariantName AS variant_name,pv.SKU AS sku,i.SystemQuantity AS system_quantity,i.CountedQuantity AS counted_quantity,i.Difference AS difference,i.Note AS note FROM dbo.StocktakeItems i INNER JOIN dbo.ProductVariants pv ON pv.Id=i.ProductVariantId INNER JOIN dbo.Products p ON p.Id=pv.ProductId WHERE i.StocktakeId=@id ORDER BY p.Name,pv.Id");res.json({success:true,data:result.recordset})}catch(error){next(error)}});
router.patch("/stocktakes/:id/items/:itemId",requireRoles("ADMIN","WAREHOUSE"),async(req,res,next)=>{try{const id=Number(req.params.id),itemId=Number(req.params.itemId),count=Number(req.body?.counted_quantity);if(!Number.isSafeInteger(id)||!Number.isSafeInteger(itemId)||!Number.isSafeInteger(count)||count<0)throw new HttpError(400,"Số lượng kiểm kê không hợp lệ.");const result=await pool.request().input("id",sql.BigInt,id).input("itemId",sql.BigInt,itemId).input("count",sql.Int,count).input("note",sql.NVarChar(500),typeof req.body?.note==="string"?req.body.note.slice(0,500):null).query("UPDATE dbo.StocktakeItems i INNER JOIN dbo.Stocktakes s ON s.Id=i.StocktakeId SET i.CountedQuantity=@count,i.Note=@note WHERE i.Id=@itemId AND i.StocktakeId=@id AND s.Status='counting'; SELECT ROW_COUNT() AS affected");if(Number(result.recordset[0]?.affected)!==1)throw new HttpError(409,"Không cập nhật được dòng kiểm kê.");res.json({success:true,data:{id:itemId,counted_quantity:count}})}catch(error){next(error)}});
router.post("/stocktakes/:id/complete",requireRoles("ADMIN","WAREHOUSE"),async(req,res,next)=>{const id=Number(req.params.id);if(!Number.isSafeInteger(id)||id<=0)return next(new HttpError(400,"Mã kiểm kê không hợp lệ."));const transaction=new sql.Transaction(pool);try{await transaction.begin();const rows=await new sql.Request(transaction).input("id",sql.BigInt,id).query("SELECT i.ProductVariantId AS variant_id,pv.ProductId AS product_id,i.SystemQuantity AS system_quantity,i.CountedQuantity AS counted_quantity FROM dbo.StocktakeItems i INNER JOIN dbo.ProductVariants pv ON pv.Id=i.ProductVariantId WHERE i.StocktakeId=@id");if(!rows.recordset.length)throw new HttpError(404,"Không tìm thấy phiếu kiểm kê.");if(rows.recordset.some((r:any)=>r.counted_quantity===null))throw new HttpError(409,"Hãy nhập số lượng thực đếm cho mọi dòng trước khi hoàn tất.");for(const r of rows.recordset){const delta=Number(r.counted_quantity)-Number(r.system_quantity);if(!delta)continue;await new sql.Request(transaction).input("variantId",sql.Int,r.variant_id).input("count",sql.Int,r.counted_quantity).query("UPDATE dbo.ProductVariants SET StockQuantity=@count,Status=CASE WHEN @count>0 THEN 'active' ELSE 'out_of_stock' END,UpdatedAt=SYSUTCDATETIME() WHERE Id=@variantId");await new sql.Request(transaction).input("variantId",sql.Int,r.variant_id).input("delta",sql.Int,delta).input("id",sql.BigInt,id).query("INSERT INTO dbo.InventoryTransactions (ProductVariantId,TransactionType,QuantityChange,ReferenceType,ReferenceId,Note) VALUES (@variantId,'adjustment',@delta,'stocktake',@id,N'Điều chỉnh theo kiểm kê')");await new sql.Request(transaction).input("productId",sql.Int,r.product_id).query("UPDATE dbo.Products SET StockQuantity=(SELECT COALESCE(SUM(StockQuantity),0) FROM dbo.ProductVariants WHERE ProductId=@productId AND Status<>'inactive'),UpdatedAt=SYSUTCDATETIME() WHERE Id=@productId")}const done=await new sql.Request(transaction).input("id",sql.BigInt,id).input("userId",sql.Int,req.auth!.userId).query("UPDATE dbo.Stocktakes SET Status='completed',CompletedByUserId=@userId,CompletedAt=SYSUTCDATETIME() OUTPUT INSERTED.Id AS id WHERE Id=@id AND Status='counting'");if(!done.recordset[0])throw new HttpError(409,"Phiếu đã hoàn tất hoặc không tồn tại.");await transaction.commit();res.json({success:true,data:done.recordset[0]})}catch(error){try{await transaction.rollback()}catch{/* already closed */}next(error)}});

router.get("/dashboard", requireAdmin, async (_req, res, next) => {
  try {
    const result = await pool.request().query(`SELECT (SELECT COUNT(*) FROM dbo.Products WHERE Status='active') AS active_products,(SELECT COUNT(*) FROM dbo.Users) AS users,(SELECT COUNT(*) FROM dbo.Orders WHERE Status='pending') AS pending_orders,(SELECT COUNT(*) FROM dbo.Orders WHERE CreatedAt>=DATEFROMPARTS(YEAR(GETDATE()),MONTH(GETDATE()),1) AND Status IN ('confirmed','preparing','shipping','delivered')) AS month_orders,(SELECT COALESCE(SUM(GrandTotal),0) FROM dbo.Orders WHERE CreatedAt>=DATEFROMPARTS(YEAR(GETDATE()),MONTH(GETDATE()),1) AND Status IN ('confirmed','preparing','shipping','delivered')) AS month_revenue`);
    const orders = await pool.request().query("SELECT TOP (5) Id AS id,OrderNo AS order_no,CustomerName AS customer_name,GrandTotal AS total,Status AS status,CreatedAt AS created_at FROM dbo.Orders ORDER BY CreatedAt DESC");
    res.json({ success: true, data: { ...result.recordset[0], recent_orders: orders.recordset } });
  } catch (error) { next(error); }
});

function toNewsSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 190);
}

function parseNewsContentInput(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item ?? "").trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/\r?\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
  }
  return [];
}

function parseNewsRow(row: Record<string, unknown>) {
  let content: string[] = [];
  try {
    const parsed = JSON.parse(String(row.content_json ?? "[]"));
    if (Array.isArray(parsed)) content = parsed.map((item) => String(item)).filter(Boolean);
  } catch {
    content = String(row.content_json ?? "").split(/\r?\n+/).map((s) => s.trim()).filter(Boolean);
  }
  const rawDate = row.published_at;
  const publishedAt =
    rawDate instanceof Date && !Number.isNaN(rawDate.getTime())
      ? `${rawDate.getFullYear()}-${String(rawDate.getMonth() + 1).padStart(2, "0")}-${String(rawDate.getDate()).padStart(2, "0")}`
      : String(rawDate ?? "").slice(0, 10);
  return {
    id: Number(row.id),
    slug: String(row.slug ?? ""),
    title: String(row.title ?? ""),
    excerpt: String(row.excerpt ?? ""),
    category: String(row.category ?? ""),
    author: String(row.author ?? "IFM Editorial"),
    source_name: row.source_name ? String(row.source_name) : "",
    source_url: row.source_url ? String(row.source_url) : "",
    image_url: String(row.image_url ?? ""),
    read_minutes: Number(row.read_minutes ?? 5),
    is_featured: Boolean(row.is_featured),
    status: String(row.status ?? "published"),
    view_count: Number(row.view_count ?? 0),
    published_at: publishedAt,
    content,
  };
}

router.get("/news", requireAdmin, async (_req, res, next) => {
  try {
    const result = await pool.request().query(`
      SELECT Id AS id, Slug AS slug, Title AS title, Excerpt AS excerpt,
             Category AS category, Author AS author, SourceName AS source_name,
             SourceUrl AS source_url, ImageUrl AS image_url, ReadMinutes AS read_minutes,
             IsFeatured AS is_featured, Status AS status, ViewCount AS view_count,
             ContentJson AS content_json, PublishedAt AS published_at
      FROM dbo.NewsArticles
      ORDER BY PublishedAt DESC, Id DESC
    `);
    res.json({ success: true, data: (result.recordset as Array<Record<string, unknown>>).map(parseNewsRow) });
  } catch (error) { next(error); }
});

router.post("/news", requireAdmin, async (req, res, next) => {
  try {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const slug = typeof req.body?.slug === "string" && req.body.slug.trim() ? toNewsSlug(req.body.slug) : toNewsSlug(title);
    const excerpt = typeof req.body?.excerpt === "string" ? req.body.excerpt.trim() : "";
    const category = typeof req.body?.category === "string" ? req.body.category.trim() : "";
    const author = typeof req.body?.author === "string" && req.body.author.trim() ? req.body.author.trim() : "Ban Biên Tập IFM";
    const sourceName = typeof req.body?.source_name === "string" && req.body.source_name.trim() ? req.body.source_name.trim().slice(0, 150) : null;
    const sourceUrl = typeof req.body?.source_url === "string" && req.body.source_url.trim() ? req.body.source_url.trim().slice(0, 500) : null;
    const imageUrl = typeof req.body?.image_url === "string" ? req.body.image_url.trim() : "";
    const readMinutes = Math.max(1, Math.min(60, Number(req.body?.read_minutes ?? 5) || 5));
    const isFeatured = Boolean(req.body?.is_featured);
    const status = req.body?.status === "draft" ? "draft" : "published";
    const paragraphs = parseNewsContentInput(req.body?.content);
    const rawDate = typeof req.body?.published_at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.body.published_at.trim())
      ? req.body.published_at.trim()
      : new Date().toISOString().slice(0, 10);

    if (title.length < 5 || title.length > 260) throw new HttpError(400, "Tiêu đề bài viết phải từ 5 đến 260 ký tự.");
    if (!slug) throw new HttpError(400, "Đường dẫn (slug) bài viết không hợp lệ.");
    if (excerpt.length < 10 || excerpt.length > 500) throw new HttpError(400, "Tóm tắt bài viết phải từ 10 đến 500 ký tự.");
    if (category.length < 2 || category.length > 80) throw new HttpError(400, "Chuyên mục bài viết không hợp lệ.");
    if (!imageUrl || imageUrl.length > 1000) throw new HttpError(400, "Vui lòng cung cấp ảnh đại diện cho bài viết.");
    if (paragraphs.length === 0) throw new HttpError(400, "Vui lòng nhập nội dung bài viết.");

    const result = await pool.request()
      .input("slug", sql.VarChar(200), slug)
      .input("title", sql.NVarChar(260), title)
      .input("excerpt", sql.NVarChar(500), excerpt)
      .input("category", sql.NVarChar(80), category)
      .input("author", sql.NVarChar(120), author.slice(0, 120))
      .input("sourceName", sql.NVarChar(150), sourceName)
      .input("sourceUrl", sql.NVarChar(500), sourceUrl)
      .input("imageUrl", sql.NVarChar(1000), imageUrl)
      .input("readMinutes", sql.Int, readMinutes)
      .input("isFeatured", sql.Bit, isFeatured)
      .input("status", sql.VarChar(20), status)
      .input("contentJson", sql.NVarChar(sql.MAX), JSON.stringify(paragraphs))
      .input("publishedAt", sql.VarChar(20), rawDate)
      .query(`
        INSERT INTO dbo.NewsArticles (
          Slug, Title, Excerpt, Category, Author, SourceName, SourceUrl,
          ImageUrl, ReadMinutes, IsFeatured, Status, ViewCount, ContentJson, PublishedAt
        )
        OUTPUT INSERTED.Id AS id, INSERTED.Slug AS slug
        VALUES (
          @slug, @title, @excerpt, @category, @author, @sourceName, @sourceUrl,
          @imageUrl, @readMinutes, @isFeatured, @status, 0, @contentJson, @publishedAt
        )
      `);
    res.status(201).json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

router.patch("/news/:id", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã bài viết không hợp lệ.");
    const currentRes = await pool.request().input("id", sql.BigInt, id).query(`
      SELECT TOP (1) Slug AS slug, Title AS title, Excerpt AS excerpt, Category AS category,
             Author AS author, SourceName AS source_name, SourceUrl AS source_url,
             ImageUrl AS image_url, ReadMinutes AS read_minutes, IsFeatured AS is_featured,
             Status AS status, ContentJson AS content_json, PublishedAt AS published_at
      FROM dbo.NewsArticles WHERE Id = @id
    `);
    const existing = currentRes.recordset[0] as Record<string, unknown> | undefined;
    if (!existing) throw new HttpError(404, "Không tìm thấy bài viết.");

    const old = parseNewsRow({ ...existing, id });
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : old.title;
    const slugInput = typeof req.body?.slug === "string" ? req.body.slug.trim() : old.slug;
    const slug = toNewsSlug(slugInput || title);
    const excerpt = typeof req.body?.excerpt === "string" ? req.body.excerpt.trim() : old.excerpt;
    const category = typeof req.body?.category === "string" ? req.body.category.trim() : old.category;
    const author = typeof req.body?.author === "string" && req.body.author.trim() ? req.body.author.trim().slice(0, 120) : old.author;
    const sourceName = req.body?.source_name !== undefined ? (String(req.body.source_name).trim().slice(0, 150) || null) : (old.source_name || null);
    const sourceUrl = req.body?.source_url !== undefined ? (String(req.body.source_url).trim().slice(0, 500) || null) : (old.source_url || null);
    const imageUrl = typeof req.body?.image_url === "string" ? req.body.image_url.trim() : old.image_url;
    const readMinutes = req.body?.read_minutes !== undefined ? Math.max(1, Math.min(60, Number(req.body.read_minutes) || 5)) : old.read_minutes;
    const isFeatured = req.body?.is_featured !== undefined ? Boolean(req.body.is_featured) : old.is_featured;
    const status = req.body?.status === "draft" ? "draft" : req.body?.status === "published" ? "published" : old.status;
    const paragraphs = req.body?.content !== undefined ? parseNewsContentInput(req.body.content) : old.content;
    const publishedAt =
      typeof req.body?.published_at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.body.published_at.trim())
        ? req.body.published_at.trim()
        : old.published_at;

    if (title.length < 5 || title.length > 260) throw new HttpError(400, "Tiêu đề bài viết phải từ 5 đến 260 ký tự.");
    if (!slug) throw new HttpError(400, "Đường dẫn (slug) bài viết không hợp lệ.");
    if (excerpt.length < 10 || excerpt.length > 500) throw new HttpError(400, "Tóm tắt bài viết phải từ 10 đến 500 ký tự.");
    if (category.length < 2 || category.length > 80) throw new HttpError(400, "Chuyên mục bài viết không hợp lệ.");
    if (!imageUrl || imageUrl.length > 1000) throw new HttpError(400, "Vui lòng cung cấp ảnh đại diện cho bài viết.");
    if (paragraphs.length === 0) throw new HttpError(400, "Vui lòng nhập nội dung bài viết.");

    await pool.request()
      .input("id", sql.BigInt, id)
      .input("slug", sql.VarChar(200), slug)
      .input("title", sql.NVarChar(260), title)
      .input("excerpt", sql.NVarChar(500), excerpt)
      .input("category", sql.NVarChar(80), category)
      .input("author", sql.NVarChar(120), author)
      .input("sourceName", sql.NVarChar(150), sourceName)
      .input("sourceUrl", sql.NVarChar(500), sourceUrl)
      .input("imageUrl", sql.NVarChar(1000), imageUrl)
      .input("readMinutes", sql.Int, readMinutes)
      .input("isFeatured", sql.Bit, isFeatured)
      .input("status", sql.VarChar(20), status)
      .input("contentJson", sql.NVarChar(sql.MAX), JSON.stringify(paragraphs))
      .input("publishedAt", sql.VarChar(20), publishedAt)
      .query(`
        UPDATE dbo.NewsArticles
        SET Slug = @slug, Title = @title, Excerpt = @excerpt, Category = @category,
            Author = @author, SourceName = @sourceName, SourceUrl = @sourceUrl,
            ImageUrl = @imageUrl, ReadMinutes = @readMinutes, IsFeatured = @isFeatured,
            Status = @status, ContentJson = @contentJson, PublishedAt = @publishedAt,
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @id
      `);
    res.json({ success: true, data: { id, slug, status, is_featured: isFeatured } });
  } catch (error) { next(error); }
});

router.delete("/news/:id", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã bài viết không hợp lệ.");
    const result = await pool.request().input("id", sql.BigInt, id)
      .query("DELETE FROM dbo.NewsArticles OUTPUT DELETED.Id AS id WHERE Id = @id");
    if (!result.recordset[0]) throw new HttpError(404, "Không tìm thấy bài viết.");
    res.json({ success: true, data: result.recordset[0] });
  } catch (error) { next(error); }
});

export default router;
