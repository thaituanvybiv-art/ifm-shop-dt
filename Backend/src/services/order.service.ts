import { randomBytes } from "node:crypto";
import sql, { MySqlRequest, MySqlTransaction } from "../config/database";
import { pool } from "../config/database";
import { HttpError } from "./product.service";
import type { CartIdentity } from "./cart.service";

export interface CheckoutInput {
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  province: string;
  district?: string;
  ward?: string;
  addressLine: string;
  postalCode?: string;
  shippingMethodId?: number;
  paymentMethod: "cod" | "bank_transfer" | "vietqr";
  customerNote?: string;
}

function cartCondition(request: MySqlRequest, identity: CartIdentity): string {
  if (identity.userId !== null) {
    request.input("userId", sql.Int, identity.userId);
    return "UserId = @userId AND SessionKey IS NULL";
  }
  if (!identity.sessionKey) throw new HttpError(400, "Thiếu mã phiên giỏ hàng.");
  request.input("sessionKey", sql.NVarChar(100), identity.sessionKey);
  return "UserId IS NULL AND SessionKey = @sessionKey";
}

function requiredText(value: unknown, field: string, max: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > max) throw new HttpError(400, `${field} không hợp lệ.`);
  return text;
}

export async function listShippingMethods() {
  const result = await pool.request().query(`
    SELECT Id AS id, Name AS name, Code AS code, Description AS description,
           BaseFee AS base_fee, FreeShippingThreshold AS free_shipping_threshold,
           EstimatedMinDays AS estimated_min_days, EstimatedMaxDays AS estimated_max_days
    FROM dbo.ShippingMethods WHERE Status = 'active' AND Code <> 'COD' ORDER BY BaseFee, Name
  `);
  return result.recordset;
}

export async function createOrder(identity: CartIdentity, userId: number | null, input: CheckoutInput) {
  const customerName = requiredText(input.customerName, "Họ tên người nhận", 150);
  const customerPhone = requiredText(input.customerPhone, "Số điện thoại", 30);
  const province = requiredText(input.province, "Tỉnh/thành", 100);
  const addressLine = requiredText(input.addressLine, "Địa chỉ", 300);
  const district = input.district?.trim().slice(0, 100) || null;
  const ward = input.ward?.trim().slice(0, 100) || null;
  const customerEmail = input.customerEmail?.trim().toLowerCase() || null;
  if (customerEmail && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) || customerEmail.length > 254)) throw new HttpError(400, "Email người nhận không hợp lệ.");
  if (input.paymentMethod !== "cod" && input.paymentMethod !== "bank_transfer" && input.paymentMethod !== "vietqr") {
    throw new HttpError(400, "Phương thức thanh toán không được hỗ trợ.");
  }
  if (input.shippingMethodId !== undefined && (!Number.isSafeInteger(input.shippingMethodId) || input.shippingMethodId <= 0)) throw new HttpError(400, "Phương thức giao hàng không hợp lệ.");

  const transaction = new MySqlTransaction(pool);
  await transaction.begin();
  try {
    const cartRequest = new MySqlRequest(transaction);
    const identityCondition = cartCondition(cartRequest, identity);
    const cartResult = await cartRequest.query(`
      SELECT TOP (1) Id AS id FROM dbo.Carts WITH (UPDLOCK, ROWLOCK)
      WHERE Status = 'active' AND ${identityCondition}
      ORDER BY Id DESC
    `);
    const cartId = Number(cartResult.recordset[0]?.id);
    if (!cartId) throw new HttpError(400, "Giỏ hàng đang trống.");

    const linesResult = await new MySqlRequest(transaction).input("cartId", sql.BigInt, cartId).query(`
      SELECT ci.Id AS cart_item_id, ci.Quantity AS quantity,
             pv.Id AS variant_id, pv.SKU AS sku,
             pv.VariantName AS variant_name, pv.Color AS color,
             pv.RAM AS ram, pv.Storage AS storage,
             CASE WHEN p.DiscountPercent IS NOT NULL AND p.DiscountStartsAt<=SYSUTCDATETIME() AND p.DiscountEndsAt>SYSUTCDATETIME() THEN CAST(ROUND(pv.Price*(1-p.DiscountPercent/100.0),0) AS decimal(18,2)) ELSE pv.Price END AS unit_price, pv.StockQuantity AS stock_quantity,
             pv.Status AS variant_status,
             p.Id AS product_id, p.Name AS product_name,
             COALESCE(pi.ImageUrl, p.ImageUrl) AS image_url
      FROM dbo.CartItems ci WITH (UPDLOCK, ROWLOCK)
      INNER JOIN dbo.ProductVariants pv WITH (UPDLOCK, ROWLOCK) ON pv.Id = ci.ProductVariantId
      INNER JOIN dbo.Products p ON p.Id = pv.ProductId
      LEFT JOIN dbo.ProductImages pi ON pi.Id = (
        SELECT image.Id FROM dbo.ProductImages image
        WHERE image.ProductId = p.Id
        ORDER BY image.IsPrimary DESC, image.SortOrder, image.Id
        LIMIT 1
      )
      WHERE ci.CartId = @cartId AND p.Status = 'active'
    `);
    const lines = linesResult.recordset as Array<Record<string, unknown>>;
    if (lines.length === 0) throw new HttpError(400, "Giỏ hàng đang trống hoặc sản phẩm không còn bán.");
    for (const line of lines) {
      if (line.variant_status !== "active" || Number(line.stock_quantity) < Number(line.quantity)) {
        throw new HttpError(409, `Sản phẩm ${String(line.product_name)} không đủ tồn kho.`);
      }
    }

    const subtotal = lines.reduce((sum, line) => sum + Number(line.unit_price) * Number(line.quantity), 0);
    if (!Number.isFinite(subtotal) || subtotal < 0) throw new HttpError(400, "Tổng tiền giỏ hàng không hợp lệ.");

    const shippingResult = input.shippingMethodId
      ? await new MySqlRequest(transaction).input("shippingId", sql.Int, input.shippingMethodId).query(`SELECT TOP (1) Id AS id, Code AS code, BaseFee AS base_fee, FreeShippingThreshold AS threshold FROM dbo.ShippingMethods WHERE Id = @shippingId AND Status = 'active' AND Code <> 'COD'`)
      : await new MySqlRequest(transaction).query(`SELECT TOP (1) Id AS id, Code AS code, BaseFee AS base_fee, FreeShippingThreshold AS threshold FROM dbo.ShippingMethods WHERE Code = 'STANDARD' AND Status = 'active'`);
    const shipping = shippingResult.recordset[0];
    if (!shipping) throw new HttpError(400, "Phương thức giao hàng không hợp lệ.");
    const shippingFee = shipping.threshold !== null && subtotal >= Number(shipping.threshold) ? 0 : Number(shipping.base_fee);
    const discountAmount = 0;
    const grandTotal = subtotal - discountAmount + shippingFee;
    const orderNo = `IFM-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const paymentStatus = input.paymentMethod === "cod" ? "unpaid" : "pending";

    const orderResult = await new MySqlRequest(transaction)
      .input("orderNo", sql.VarChar(40), orderNo)
      .input("userId", sql.Int, userId)
      .input("shippingMethodId", sql.Int, Number(shipping.id))
      .input("customerName", sql.NVarChar(150), customerName)
      .input("customerEmail", sql.NVarChar(254), customerEmail)
      .input("customerPhone", sql.NVarChar(30), customerPhone)
      .input("addressLine", sql.NVarChar(300), addressLine)
      .input("ward", sql.NVarChar(100), ward)
      .input("district", sql.NVarChar(100), district)
      .input("province", sql.NVarChar(100), province)
      .input("postalCode", sql.NVarChar(20), input.postalCode?.trim().slice(0, 20) || null)
      .input("subtotal", sql.Decimal(18, 2), subtotal)
      .input("discountAmount", sql.Decimal(18, 2), discountAmount)
      .input("shippingFee", sql.Decimal(18, 2), shippingFee)
      .input("grandTotal", sql.Decimal(18, 2), grandTotal)
      .input("paymentStatus", sql.VarChar(30), paymentStatus)
      .input("customerNote", sql.NVarChar(1000), input.customerNote?.trim().slice(0, 1000) || null)
      .query(`
        INSERT INTO dbo.Orders (
          OrderNo, UserId, AddressId, ShippingMethodId, PromotionId,
          CustomerName, CustomerEmail, CustomerPhone,
          ShippingAddressLine, ShippingWard, ShippingDistrict,
          ShippingCity, ShippingProvince, ShippingPostalCode,
          Subtotal, DiscountAmount, ShippingFee, GrandTotal,
          Currency, Status, PaymentStatus, CustomerNote
        )
        OUTPUT INSERTED.Id AS id, INSERTED.OrderNo AS order_no
        VALUES (
          @orderNo, @userId, NULL, @shippingMethodId, NULL,
          @customerName, @customerEmail, @customerPhone,
          @addressLine, @ward, @district,
          @province, @province, @postalCode,
          @subtotal, @discountAmount, @shippingFee, @grandTotal,
          'VND', 'pending', @paymentStatus, @customerNote
        )
      `);
    const order = orderResult.recordset[0] as { id: number; order_no: string };

    for (const line of lines) {
      const qty = Number(line.quantity);
      const variantId = Number(line.variant_id);
      const productId = Number(line.product_id);
      const unitPrice = Number(line.unit_price);
      const lineTotal = qty * unitPrice;

      await new MySqlRequest(transaction)
        .input("orderId", sql.BigInt, order.id)
        .input("productId", sql.Int, productId)
        .input("variantId", sql.Int, variantId)
        .input("productName", sql.NVarChar(200), String(line.product_name))
        .input("sku", sql.NVarChar(100), String(line.sku))
        .input("variantDescription", sql.NVarChar(250), [line.variant_name, line.color, line.ram, line.storage].filter(Boolean).join(" · ") || null)
        .input("imageUrl", sql.NVarChar(1000), line.image_url ?? null)
        .input("quantity", sql.Int, qty)
        .input("unitPrice", sql.Decimal(18, 2), unitPrice)
        .input("lineTotal", sql.Decimal(18, 2), lineTotal)
        .query(`INSERT INTO dbo.OrderItems (OrderId, ProductId, ProductVariantId, ProductName, SKU, VariantDescription, ImageUrl, Quantity, UnitPrice, LineTotal) VALUES (@orderId, @productId, @variantId, @productName, @sku, @variantDescription, @imageUrl, @quantity, @unitPrice, @lineTotal)`);

      const stockUpdate = await new MySqlRequest(transaction)
        .input("variantId", sql.Int, variantId)
        .input("quantity", sql.Int, qty)
        .query(`
          UPDATE dbo.ProductVariants
          SET StockQuantity = StockQuantity - @quantity,
              Status = CASE WHEN StockQuantity - @quantity <= 0 THEN 'out_of_stock' ELSE 'active' END,
              UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @variantId AND StockQuantity >= @quantity AND Status = 'active';
          SELECT @@ROWCOUNT AS affected;
        `);
      if (Number(stockUpdate.recordset[0]?.affected) !== 1) throw new HttpError(409, "Tồn kho vừa thay đổi. Vui lòng tải lại giỏ hàng.");

      await new MySqlRequest(transaction)
        .input("variantId", sql.Int, variantId)
        .input("productId", sql.Int, productId)
        .input("quantityChange", sql.Int, -qty)
        .input("orderId", sql.BigInt, order.id)
        .query(`INSERT INTO dbo.InventoryTransactions (ProductVariantId, TransactionType, QuantityChange, ReferenceType, ReferenceId, Note) VALUES (@variantId, 'reservation', @quantityChange, 'order', @orderId, N'Giữ hàng khi tạo đơn')`);

      await new MySqlRequest(transaction).input("productId", sql.Int, productId).query(`
        UPDATE dbo.Products
        SET StockQuantity = COALESCE((SELECT SUM(StockQuantity) FROM dbo.ProductVariants WHERE ProductId = @productId), 0),
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @productId
      `);
    }

    await new MySqlRequest(transaction)
      .input("orderId", sql.BigInt, order.id)
      .query(`INSERT INTO dbo.OrderStatusHistory (OrderId, PreviousStatus, NewStatus, Note) VALUES (@orderId, NULL, 'pending', N'Khách tạo đơn hàng')`);

    const paymentProvider =
      input.paymentMethod === "vietqr"
        ? "vietqr"
        : input.paymentMethod === "bank_transfer"
          ? "manual_bank_transfer"
          : "cash_on_delivery";

    await new MySqlRequest(transaction)
      .input("orderId", sql.BigInt, order.id)
      .input("paymentMethod", sql.VarChar(40), input.paymentMethod)
      .input("provider", sql.NVarChar(80), paymentProvider)
      .input("amount", sql.Decimal(18, 2), grandTotal)
      .input("status", sql.VarChar(30), "pending")
      .query(`INSERT INTO dbo.Payments (OrderId, PaymentMethod, Provider, Amount, Currency, Status) VALUES (@orderId, @paymentMethod, @provider, @amount, 'VND', @status)`);

    await new MySqlRequest(transaction).input("cartId", sql.BigInt, cartId).query(`UPDATE dbo.Carts SET Status = 'converted', UpdatedAt = SYSUTCDATETIME() WHERE Id = @cartId`);
    await transaction.commit();

    return {
      orderId: Number(order.id),
      orderNo: order.order_no,
      subtotal,
      shippingFee,
      discountAmount,
      total: grandTotal,
      status: "pending",
      paymentStatus,
      paymentMethod: input.paymentMethod,
      note:
        input.paymentMethod === "vietqr"
          ? "Vui lòng quét mã VietQR và chuyển khoản đúng số tiền cùng nội dung mã đơn hàng để cửa hàng xác nhận nhanh."
          : input.paymentMethod === "bank_transfer"
            ? "Đơn hàng đang chờ xác nhận chuyển khoản từ cửa hàng."
            : "Đơn hàng COD đã được ghi nhận.",
    };
  } catch (error) {
    try { await transaction.rollback(); } catch { /* transaction may already be closed */ }
    throw error;
  }
}

export async function getMyOrders(userId: number) {
  const result = await pool.request().input("userId", sql.Int, userId).query(`
    SELECT Id AS id, OrderNo AS order_no, GrandTotal AS total,
           Status AS status, PaymentStatus AS payment_status, CreatedAt AS created_at
    FROM dbo.Orders WHERE UserId = @userId ORDER BY CreatedAt DESC
  `);
  return result.recordset;
}

export async function getMyOrderDetail(userId: number, orderId: number) {
  const result = await pool.request().input("userId", sql.Int, userId).input("orderId", sql.BigInt, orderId).query(`
    SELECT Id AS id, OrderNo AS order_no, CustomerName AS customer_name,
           CustomerEmail AS customer_email, CustomerPhone AS customer_phone,
           ShippingAddressLine AS address_line, ShippingWard AS ward,
           ShippingDistrict AS district, ShippingProvince AS province,
           Subtotal AS subtotal, DiscountAmount AS discount_amount,
           ShippingFee AS shipping_fee, GrandTotal AS total,
           Status AS status, PaymentStatus AS payment_status,
           CustomerNote AS customer_note, CreatedAt AS created_at
    FROM dbo.Orders WHERE Id = @orderId AND UserId = @userId
  `);
  const order = result.recordset[0];
  if (!order) throw new HttpError(404, "Không tìm thấy đơn hàng.");
  const items = await pool.request().input("orderId", sql.BigInt, orderId).query(`
    SELECT ProductId AS product_id, ProductVariantId AS variant_id,
           ProductName AS product_name, SKU AS sku,
           VariantDescription AS variant_description, ImageUrl AS image_url,
           Quantity AS quantity, UnitPrice AS unit_price, LineTotal AS line_total
    FROM dbo.OrderItems WHERE OrderId = @orderId ORDER BY Id
  `);
  const history = await pool.request().input("orderId", sql.BigInt, orderId).query(`
    SELECT Id AS id, PreviousStatus AS previous_status, NewStatus AS new_status,
           Note AS note, CreatedAt AS created_at
    FROM dbo.OrderStatusHistory WHERE OrderId = @orderId ORDER BY CreatedAt DESC, Id DESC
  `);
  return { ...order, items: items.recordset, history: history.recordset };
}
