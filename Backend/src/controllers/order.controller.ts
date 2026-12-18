import type { Request, Response, NextFunction } from "express";
import { HttpError } from "../services/product.service";
import sql from "../config/database";
import { pool } from "../config/database";
import type { CartIdentity, } from "../services/cart.service";
import { createOrder, getMyOrderDetail, getMyOrders, listShippingMethods, type CheckoutInput } from "../services/order.service";

function identity(req: Request): CartIdentity {
  if (req.auth) return { userId: req.auth.userId, sessionKey: null };
  const key = req.header("x-cart-session")?.trim() ?? "";
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(key)) throw new HttpError(400, "Mã phiên giỏ hàng không hợp lệ.");
  return { userId: null, sessionKey: key };
}
function positiveId(value: string | string[] | undefined): number {
  const text = Array.isArray(value) ? value[0] : value;
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) throw new HttpError(400, "Mã đơn hàng không hợp lệ.");
  return parsed;
}
export async function shippingMethods(_req: Request, res: Response, next: NextFunction) {
  try { res.json({ success: true, data: await listShippingMethods() }); } catch (error) { next(error); }
}
export async function checkout(req: Request, res: Response, next: NextFunction) {
  try {
    const identityValue = identity(req);
    const body = req.body as CheckoutInput;
    const order = await createOrder(identityValue, req.auth?.userId ?? null, body);
    res.status(201).json({ success: true, data: order, message: "Tạo đơn hàng thành công." });
  } catch (error) { next(error); }
}
export async function myOrders(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.auth) throw new HttpError(401, "Vui lòng đăng nhập.");
    res.json({ success: true, data: await getMyOrders(req.auth.userId) });
  } catch (error) { next(error); }
}
export async function myOrderDetail(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.auth) throw new HttpError(401, "Vui lòng đăng nhập.");
    res.json({ success: true, data: await getMyOrderDetail(req.auth.userId, positiveId(req.params.orderId)) });
  } catch (error) { next(error); }
}

export async function cancelMyOrder(req: Request, res: Response, next: NextFunction) {
  const transaction = new sql.Transaction(pool);
  try {
    if (!req.auth) throw new HttpError(401, "Vui lòng đăng nhập.");
    const orderId = positiveId(req.params.orderId);
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 450) : "";
    if (reason.length < 5) throw new HttpError(400, "Vui lòng chọn hoặc nhập lý do hủy đơn (ít nhất 5 ký tự).");
    await transaction.begin();
    const order = await new sql.Request(transaction).input("id", sql.BigInt, orderId).input("userId", sql.Int, req.auth.userId).query("SELECT Status AS status FROM dbo.Orders WITH (UPDLOCK,ROWLOCK) WHERE Id=@id AND UserId=@userId");
    if (!order.recordset[0]) throw new HttpError(404, "Không tìm thấy đơn hàng của bạn.");
    if (order.recordset[0].status !== "pending") throw new HttpError(409, "Chỉ có thể hủy đơn khi đơn hàng còn chờ xác nhận.");
    await new sql.Request(transaction).input("id", sql.BigInt, orderId).query("UPDATE dbo.Orders SET Status='cancelled',UpdatedAt=SYSUTCDATETIME() WHERE Id=@id");
    await new sql.Request(transaction)
      .input("id", sql.BigInt, orderId)
      .input("note", sql.NVarChar(500), `Khách hàng hủy đơn: ${reason}`)
      .query("INSERT INTO dbo.OrderStatusHistory(OrderId,PreviousStatus,NewStatus,Note) VALUES(@id,'pending','cancelled',@note)");
    const lines = await new sql.Request(transaction).input("id", sql.BigInt, orderId).query("SELECT ProductVariantId AS variant_id,ProductId AS product_id,Quantity AS quantity FROM dbo.OrderItems WHERE OrderId=@id");
    for (const line of lines.recordset) {
      await new sql.Request(transaction).input("variantId", sql.Int, line.variant_id).input("quantity", sql.Int, line.quantity).query("UPDATE dbo.ProductVariants SET StockQuantity=StockQuantity+@quantity,Status='active',UpdatedAt=SYSUTCDATETIME() WHERE Id=@variantId");
      await new sql.Request(transaction).input("variantId", sql.Int, line.variant_id).input("productId", sql.Int, line.product_id).input("quantity", sql.Int, line.quantity).input("id", sql.BigInt, orderId).input("userId", sql.Int, req.auth.userId).query("INSERT INTO dbo.InventoryTransactions(ProductVariantId,TransactionType,QuantityChange,ReferenceType,ReferenceId,CreatedByUserId,Note) VALUES(@variantId,'release',@quantity,'order',@id,@userId,N'Hoàn tồn khi khách hủy đơn')");
      await new sql.Request(transaction).input("productId", sql.Int, line.product_id).query("UPDATE dbo.Products SET StockQuantity=(SELECT COALESCE(SUM(StockQuantity),0) FROM dbo.ProductVariants WHERE ProductId=@productId AND Status<>'inactive'),UpdatedAt=SYSUTCDATETIME() WHERE Id=@productId");
    }
    await transaction.commit();
    res.json({ success: true, data: { id: orderId, status: "cancelled" } });
  } catch (error) { try { await transaction.rollback(); } catch { /* transaction may already be closed */ } next(error); }
}

export async function requestMyReturn(req: Request, res: Response, next: NextFunction) {
  const transaction = new sql.Transaction(pool);
  try {
    if (!req.auth) throw new HttpError(401, "Vui lòng đăng nhập.");
    const orderId = positiveId(req.params.orderId);
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : "";
    if (reason.length < 5) throw new HttpError(400, "Vui lòng nhập lý do đổi trả (ít nhất 5 ký tự).");
    await transaction.begin();
    const order = await new sql.Request(transaction).input("id", sql.BigInt, orderId).input("userId", sql.Int, req.auth.userId).query("SELECT Status AS status FROM dbo.Orders WITH (UPDLOCK,ROWLOCK) WHERE Id=@id AND UserId=@userId");
    if (!order.recordset[0]) throw new HttpError(404, "Không tìm thấy đơn hàng của bạn.");
    if (order.recordset[0].status !== "delivered") throw new HttpError(409, "Chỉ gửi yêu cầu đổi trả cho đơn hàng đã giao.");
    await new sql.Request(transaction).input("id", sql.BigInt, orderId).input("note", sql.NVarChar(500), `Khách yêu cầu đổi trả: ${reason}`).query("UPDATE dbo.Orders SET Status='return_requested',UpdatedAt=SYSUTCDATETIME() WHERE Id=@id; INSERT INTO dbo.OrderStatusHistory(OrderId,PreviousStatus,NewStatus,Note) VALUES(@id,'delivered','return_requested',@note)");
    await transaction.commit();
    res.json({ success: true, data: { id: orderId, status: "return_requested" } });
  } catch (error) { try { await transaction.rollback(); } catch { /* transaction may already be closed */ } next(error); }
}

export async function revertOrderToCart(req: Request, res: Response, next: NextFunction) {
  const transaction = new sql.Transaction(pool);
  try {
    if (!req.auth) throw new HttpError(401, "Vui lòng đăng nhập.");
    const orderId = positiveId(req.params.orderId);
    const userId = req.auth.userId;

    await transaction.begin();
    const order = await new sql.Request(transaction)
      .input("id", sql.BigInt, orderId)
      .input("userId", sql.Int, userId)
      .query("SELECT Status AS status FROM dbo.Orders WITH (UPDLOCK,ROWLOCK) WHERE Id=@id AND UserId=@userId");
    if (!order.recordset[0]) throw new HttpError(404, "Không tìm thấy đơn hàng của bạn.");
    if (order.recordset[0].status !== "pending") {
      throw new HttpError(409, "Đơn hàng đã được xử lý nên không thể quay lại trang thanh toán.");
    }

    await new sql.Request(transaction)
      .input("id", sql.BigInt, orderId)
      .query("UPDATE dbo.Orders SET Status='cancelled',UpdatedAt=SYSUTCDATETIME() WHERE Id=@id");
    await new sql.Request(transaction)
      .input("id", sql.BigInt, orderId)
      .query("INSERT INTO dbo.OrderStatusHistory(OrderId,PreviousStatus,NewStatus,Note) VALUES(@id,'pending','cancelled',N'Khách quay lại trang thanh toán trước khi chuyển khoản')");

    const lines = await new sql.Request(transaction)
      .input("id", sql.BigInt, orderId)
      .query("SELECT ProductVariantId AS variant_id,ProductId AS product_id,Quantity AS quantity FROM dbo.OrderItems WHERE OrderId=@id");

    // Restore stock
    for (const line of lines.recordset) {
      await new sql.Request(transaction)
        .input("variantId", sql.Int, line.variant_id)
        .input("quantity", sql.Int, line.quantity)
        .query("UPDATE dbo.ProductVariants SET StockQuantity=StockQuantity+@quantity,Status='active',UpdatedAt=SYSUTCDATETIME() WHERE Id=@variantId");
      await new sql.Request(transaction)
        .input("variantId", sql.Int, line.variant_id)
        .input("quantity", sql.Int, line.quantity)
        .input("id", sql.BigInt, orderId)
        .input("userId", sql.Int, userId)
        .query("INSERT INTO dbo.InventoryTransactions(ProductVariantId,TransactionType,QuantityChange,ReferenceType,ReferenceId,CreatedByUserId,Note) VALUES(@variantId,'release',@quantity,'order',@id,@userId,N'Hoàn tồn khi khách quay lại trang thanh toán')");
      await new sql.Request(transaction)
        .input("productId", sql.Int, line.product_id)
        .query("UPDATE dbo.Products SET StockQuantity=(SELECT COALESCE(SUM(StockQuantity),0) FROM dbo.ProductVariants WHERE ProductId=@productId AND Status<>'inactive'),UpdatedAt=SYSUTCDATETIME() WHERE Id=@productId");
    }

    // Restore items into customer's active cart
    const activeCart = await new sql.Request(transaction)
      .input("userId", sql.Int, userId)
      .query("SELECT TOP (1) Id AS id FROM dbo.Carts WHERE UserId=@userId AND SessionKey IS NULL AND Status='active' ORDER BY Id DESC");
    let cartId = Number(activeCart.recordset[0]?.id ?? 0);
    if (!cartId) {
      const createdCart = await new sql.Request(transaction)
        .input("userId", sql.Int, userId)
        .query("INSERT INTO dbo.Carts (UserId, SessionKey, Status) OUTPUT INSERTED.Id AS id VALUES (@userId, NULL, 'active')");
      cartId = Number(createdCart.recordset[0]?.id ?? 0);
    }

    if (cartId > 0) {
      for (const line of lines.recordset) {
        const existing = await new sql.Request(transaction)
          .input("cartId", sql.BigInt, cartId)
          .input("variantId", sql.Int, line.variant_id)
          .query("SELECT Id AS id, Quantity AS quantity FROM dbo.CartItems WHERE CartId=@cartId AND ProductVariantId=@variantId");
        if (existing.recordset[0]) {
          await new sql.Request(transaction)
            .input("itemId", sql.BigInt, existing.recordset[0].id)
            .input("quantity", sql.Int, Number(existing.recordset[0].quantity) + Number(line.quantity))
            .query("UPDATE dbo.CartItems SET Quantity=@quantity,UpdatedAt=SYSUTCDATETIME() WHERE Id=@itemId");
        } else {
          await new sql.Request(transaction)
            .input("cartId", sql.BigInt, cartId)
            .input("variantId", sql.Int, line.variant_id)
            .input("quantity", sql.Int, line.quantity)
            .query("INSERT INTO dbo.CartItems (CartId, ProductVariantId, Quantity) VALUES (@cartId, @variantId, @quantity)");
        }
      }
    }

    await transaction.commit();
    res.json({ success: true, data: { id: orderId, reverted: true } });
  } catch (error) {
    try { await transaction.rollback(); } catch { /* transaction may already be closed */ }
    next(error);
  }
}
