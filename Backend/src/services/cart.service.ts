import sql, { MySqlRequest, MySqlTransaction } from "../config/database";
import { pool } from "../config/database";
import { HttpError } from "./product.service";

export interface CartIdentity { userId: number | null; sessionKey: string | null; }

function applyIdentity(request: MySqlRequest, identity: CartIdentity): string {
  if (identity.userId !== null) {
    request.input("userId", sql.Int, identity.userId);
    return "UserId = @userId AND SessionKey IS NULL";
  }
  if (!identity.sessionKey) throw new HttpError(400, "Thiếu mã phiên giỏ hàng. Hãy tải lại trang.");
  request.input("sessionKey", sql.NVarChar(100), identity.sessionKey);
  return "UserId IS NULL AND SessionKey = @sessionKey";
}

async function getActiveCartId(identity: CartIdentity, transaction?: MySqlTransaction): Promise<number | null> {
  const request = transaction ? new MySqlRequest(transaction) : pool.request();
  const condition = applyIdentity(request, identity);
  const result = await request.query(`SELECT TOP (1) Id FROM dbo.Carts WHERE Status = 'active' AND ${condition} ORDER BY Id DESC`);
  return result.recordset[0]?.Id ?? null;
}

async function getOrCreateCartId(identity: CartIdentity, transaction: MySqlTransaction): Promise<number> {
  const existingId = await getActiveCartId(identity, transaction);
  if (existingId) return Number(existingId);
  const request = new MySqlRequest(transaction);
  if (identity.userId !== null) {
    request.input("userId", sql.Int, identity.userId);
    const result = await request.query(`INSERT INTO dbo.Carts (UserId, SessionKey, Status) OUTPUT INSERTED.Id AS id VALUES (@userId, NULL, 'active')`);
    return Number(result.recordset[0].id);
  }
  if (!identity.sessionKey) throw new HttpError(400, "Thiếu mã phiên giỏ hàng.");
  request.input("sessionKey", sql.NVarChar(100), identity.sessionKey);
  const result = await request.query(`INSERT INTO dbo.Carts (UserId, SessionKey, Status) OUTPUT INSERTED.Id AS id VALUES (NULL, @sessionKey, 'active')`);
  return Number(result.recordset[0].id);
}

export async function readCart(identity: CartIdentity) {
  const cartId = await getActiveCartId(identity);
  if (!cartId) return { cartId: null, items: [], itemCount: 0, subtotal: 0 };
  const result = await pool.request().input("cartId", sql.BigInt, cartId).query(`
    SELECT ci.Id AS id, ci.ProductVariantId AS product_variant_id,
           ci.Quantity AS quantity, pv.SKU AS sku, pv.VariantName AS variant_name,
           pv.Color AS color, pv.RAM AS ram, pv.Storage AS storage,
           CASE WHEN p.DiscountPercent IS NOT NULL AND p.DiscountStartsAt<=SYSUTCDATETIME() AND p.DiscountEndsAt>SYSUTCDATETIME() THEN CAST(ROUND(pv.Price*(1-p.DiscountPercent/100.0),0) AS decimal(18,2)) ELSE pv.Price END AS unit_price,
           pv.Price AS original_unit_price, pv.StockQuantity AS stock_quantity,
           p.Id AS product_id, p.Name AS product_name, p.Slug AS product_slug,
           COALESCE(pi.ImageUrl, p.ImageUrl) AS image_url,
           b.Name AS brand_name,
           CAST(CASE WHEN p.DiscountPercent IS NOT NULL AND p.DiscountStartsAt<=SYSUTCDATETIME() AND p.DiscountEndsAt>SYSUTCDATETIME() THEN ROUND(pv.Price*(1-p.DiscountPercent/100.0),0) ELSE pv.Price END * ci.Quantity AS DECIMAL(18,2)) AS line_total
    FROM dbo.CartItems ci
    INNER JOIN dbo.ProductVariants pv ON pv.Id = ci.ProductVariantId
    INNER JOIN dbo.Products p ON p.Id = pv.ProductId
    LEFT JOIN dbo.Brands b ON b.Id = p.BrandId
    LEFT JOIN dbo.ProductImages pi ON pi.Id = (
      SELECT image.Id FROM dbo.ProductImages image
      WHERE image.ProductId = p.Id
      ORDER BY image.IsPrimary DESC, image.SortOrder, image.Id
      LIMIT 1
    )
    WHERE ci.CartId = @cartId
    ORDER BY ci.Id DESC
  `);
  const items = result.recordset.map((item: Record<string, unknown>) => ({
    ...item,
    id: Number(item.id),
    product_variant_id: Number(item.product_variant_id),
    quantity: Number(item.quantity),
    stock_quantity: Number(item.stock_quantity),
    unit_price: Number(item.unit_price),
    line_total: Number(item.line_total),
  }));
  return {
    cartId,
    items,
    itemCount: items.reduce((sum: number, item: { quantity: number }) => sum + item.quantity, 0),
    subtotal: items.reduce((sum: number, item: { line_total: number }) => sum + item.line_total, 0),
  };
}

export async function addCartItem(identity: CartIdentity, variantId: number, quantity: number) {
  if (!Number.isSafeInteger(variantId) || variantId <= 0) throw new HttpError(400, "Phiên bản sản phẩm không hợp lệ.");
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 99) throw new HttpError(400, "Số lượng phải từ 1 đến 99.");
  const transaction = new MySqlTransaction(pool);
  await transaction.begin();
  try {
    const variantResult = await new MySqlRequest(transaction).input("variantId", sql.Int, variantId).query(`
      SELECT Id AS id, ProductId AS product_id, StockQuantity AS stock_quantity, Status AS status
      FROM dbo.ProductVariants WITH (UPDLOCK, ROWLOCK)
      WHERE Id = @variantId
    `);
    const variant = variantResult.recordset[0];
    if (!variant || variant.status !== "active" || Number(variant.stock_quantity) <= 0) throw new HttpError(409, "Phiên bản sản phẩm hiện đã hết hàng.");

    const cartId = await getOrCreateCartId(identity, transaction);
    const existing = await new MySqlRequest(transaction)
      .input("cartId", sql.BigInt, cartId)
      .input("variantId", sql.Int, variantId)
      .query("SELECT Id AS id, Quantity AS quantity FROM dbo.CartItems WITH (UPDLOCK, ROWLOCK) WHERE CartId = @cartId AND ProductVariantId = @variantId");
    const existingRow = existing.recordset[0] as { id: number; quantity: number } | undefined;
    const desired = Number(existingRow?.quantity ?? 0) + quantity;
    if (desired > Number(variant.stock_quantity)) throw new HttpError(409, `Số lượng vượt quá tồn kho hiện tại (${variant.stock_quantity}).`);

    const change = new MySqlRequest(transaction)
      .input("cartId", sql.BigInt, cartId)
      .input("variantId", sql.Int, variantId)
      .input("quantity", sql.Int, desired);
    if (existingRow) {
      await change.input("itemId", sql.BigInt, existingRow.id).query("UPDATE dbo.CartItems SET Quantity = @quantity, UpdatedAt = SYSUTCDATETIME() WHERE Id = @itemId");
    } else {
      await change.query("INSERT INTO dbo.CartItems (CartId, ProductVariantId, Quantity) VALUES (@cartId, @variantId, @quantity)");
    }
    await transaction.commit();
    return readCart(identity);
  } catch (error) {
    try { await transaction.rollback(); } catch { /* already rolled back */ }
    throw error;
  }
}

export async function updateCartItem(identity: CartIdentity, itemId: number, quantity: number) {
  if (!Number.isSafeInteger(itemId) || itemId <= 0) throw new HttpError(400, "Mã mặt hàng không hợp lệ.");
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 99) throw new HttpError(400, "Số lượng phải từ 1 đến 99.");
  const transaction = new MySqlTransaction(pool);
  await transaction.begin();
  try {
    const findRequest = new MySqlRequest(transaction).input("itemId", sql.BigInt, itemId);
    const identityCondition = applyIdentity(findRequest, identity);
    const itemResult = await findRequest.query(`
      SELECT ci.Id AS id, ci.ProductVariantId AS variant_id
      FROM dbo.CartItems ci
      INNER JOIN dbo.Carts c ON c.Id = ci.CartId
      WHERE ci.Id = @itemId AND c.Status = 'active' AND ${identityCondition}
    `);
    const item = itemResult.recordset[0];
    if (!item) throw new HttpError(404, "Không tìm thấy mặt hàng trong giỏ hàng.");
    const variantResult = await new MySqlRequest(transaction).input("variantId", sql.Int, item.variant_id).query("SELECT StockQuantity AS stock, Status AS status FROM dbo.ProductVariants WITH (UPDLOCK, ROWLOCK) WHERE Id = @variantId");
    const variant = variantResult.recordset[0];
    if (!variant || Number(variant.stock) < quantity || variant.status !== "active") throw new HttpError(409, "Số lượng vượt quá tồn kho hiện tại.");
    await new MySqlRequest(transaction).input("itemId", sql.BigInt, itemId).input("quantity", sql.Int, quantity).query("UPDATE dbo.CartItems SET Quantity = @quantity, UpdatedAt = SYSUTCDATETIME() WHERE Id = @itemId");
    await transaction.commit();
    return readCart(identity);
  } catch (error) {
    try { await transaction.rollback(); } catch { /* already rolled back */ }
    throw error;
  }
}

export async function removeCartItem(identity: CartIdentity, itemId: number) {
  if (!Number.isSafeInteger(itemId) || itemId <= 0) throw new HttpError(400, "Mã mặt hàng không hợp lệ.");
  const request = pool.request().input("itemId", sql.BigInt, itemId);
  const identityCondition = applyIdentity(request, identity);
  await request.query(`DELETE ci FROM dbo.CartItems ci INNER JOIN dbo.Carts c ON c.Id = ci.CartId WHERE ci.Id = @itemId AND c.Status = 'active' AND ${identityCondition}`);
  return readCart(identity);
}

export async function clearCart(identity: CartIdentity) {
  const request = pool.request();
  const identityCondition = applyIdentity(request, identity);
  await request.query(`DELETE ci FROM dbo.CartItems ci INNER JOIN dbo.Carts c ON c.Id = ci.CartId WHERE c.Status = 'active' AND ${identityCondition}`);
  return readCart(identity);
}


/** Merge a guest cart into the signed-in user's active cart after login/register. */
export async function mergeGuestCartIntoUser(userId: number, sessionKey: string) {
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new HttpError(400, "Tài khoản không hợp lệ.");
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(sessionKey)) throw new HttpError(400, "Mã phiên giỏ hàng không hợp lệ.");

  const transaction = new MySqlTransaction(pool);
  await transaction.begin();
  try {
    const guestResult = await new MySqlRequest(transaction)
      .input("sessionKey", sql.NVarChar(100), sessionKey)
      .query(`SELECT TOP (1) Id AS id FROM dbo.Carts WITH (UPDLOCK, ROWLOCK) WHERE UserId IS NULL AND SessionKey = @sessionKey AND Status = 'active' ORDER BY Id DESC`);
    const guestCartId = Number(guestResult.recordset[0]?.id);
    if (!guestCartId) {
      await transaction.commit();
      return readCart({ userId, sessionKey: null });
    }

    const userCartId = await getOrCreateCartId({ userId, sessionKey: null }, transaction);
    const guestItems = await new MySqlRequest(transaction)
      .input("guestCartId", sql.BigInt, guestCartId)
      .query(`SELECT ProductVariantId AS variant_id, Quantity AS quantity FROM dbo.CartItems WHERE CartId = @guestCartId`);

    for (const row of guestItems.recordset as Array<{ variant_id: number; quantity: number }>) {
      const variantId = Number(row.variant_id);
      const guestQuantity = Number(row.quantity);
      const stockResult = await new MySqlRequest(transaction)
        .input("variantId", sql.Int, variantId)
        .query(`SELECT StockQuantity AS stock, Status AS status FROM dbo.ProductVariants WITH (UPDLOCK, ROWLOCK) WHERE Id = @variantId`);
      const variant = stockResult.recordset[0];
      if (!variant || variant.status !== "active" || Number(variant.stock) <= 0) continue;

      const existingResult = await new MySqlRequest(transaction)
        .input("cartId", sql.BigInt, userCartId)
        .input("variantId", sql.Int, variantId)
        .query(`SELECT TOP (1) Id AS id, Quantity AS quantity FROM dbo.CartItems WITH (UPDLOCK, ROWLOCK) WHERE CartId = @cartId AND ProductVariantId = @variantId`);
      const existing = existingResult.recordset[0] as { id: number; quantity: number } | undefined;
      const mergedQuantity = Math.min(Number(variant.stock), Number(existing?.quantity ?? 0) + guestQuantity);
      if (mergedQuantity <= 0) continue;

      const mutation = new MySqlRequest(transaction)
        .input("cartId", sql.BigInt, userCartId)
        .input("variantId", sql.Int, variantId)
        .input("quantity", sql.Int, mergedQuantity);
      if (existing) {
        await mutation.input("itemId", sql.BigInt, existing.id).query(`UPDATE dbo.CartItems SET Quantity = @quantity, UpdatedAt = SYSUTCDATETIME() WHERE Id = @itemId`);
      } else {
        await mutation.query(`INSERT INTO dbo.CartItems (CartId, ProductVariantId, Quantity) VALUES (@cartId, @variantId, @quantity)`);
      }
    }

    await new MySqlRequest(transaction)
      .input("guestCartId", sql.BigInt, guestCartId)
      .query(`UPDATE dbo.Carts SET Status = 'converted', UpdatedAt = SYSUTCDATETIME() WHERE Id = @guestCartId`);
    await transaction.commit();
    return readCart({ userId, sessionKey: null });
  } catch (error) {
    try { await transaction.rollback(); } catch { /* already rolled back */ }
    throw error;
  }
}
