import type { Request, Response, NextFunction } from "express";
import { HttpError } from "../services/product.service";
import { addCartItem, clearCart, mergeGuestCartIntoUser, readCart, removeCartItem, updateCartItem, type CartIdentity } from "../services/cart.service";

function identity(req: Request): CartIdentity {
  if (req.auth) return { userId: req.auth.userId, sessionKey: null };
  const raw = req.header("x-cart-session")?.trim() ?? "";
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(raw)) throw new HttpError(400, "Mã phiên giỏ hàng không hợp lệ.");
  return { userId: null, sessionKey: raw };
}
function routeId(value: string | string[] | undefined): number {
  const text = Array.isArray(value) ? value[0] : value;
  const id = Number(text);
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, "Mã mặt hàng không hợp lệ.");
  return id;
}

export async function getCart(req: Request, res: Response, next: NextFunction) {
  try { res.json({ success: true, data: await readCart(identity(req)) }); } catch (error) { next(error); }
}
export async function addItem(req: Request, res: Response, next: NextFunction) {
  try {
    const variantId = Number(req.body.productVariantId);
    const quantity = Number(req.body.quantity ?? 1);
    const data = await addCartItem(identity(req), variantId, quantity);
    res.status(201).json({ success: true, data, message: "Đã cập nhật giỏ hàng." });
  } catch (error) { next(error); }
}
export async function updateItem(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await updateCartItem(identity(req), routeId(req.params.itemId), Number(req.body.quantity));
    res.json({ success: true, data });
  } catch (error) { next(error); }
}
export async function removeItem(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await removeCartItem(identity(req), routeId(req.params.itemId));
    res.json({ success: true, data });
  } catch (error) { next(error); }
}
export async function emptyCart(req: Request, res: Response, next: NextFunction) {
  try { res.json({ success: true, data: await clearCart(identity(req)) }); } catch (error) { next(error); }
}


export async function mergeGuestCart(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.auth) throw new HttpError(401, "Vui lòng đăng nhập để đồng bộ giỏ hàng.");
    const sessionKey = req.header("x-cart-session")?.trim() ?? "";
    const data = await mergeGuestCartIntoUser(req.auth.userId, sessionKey);
    res.json({ success: true, data, message: "Đã đồng bộ giỏ hàng." });
  } catch (error) { next(error); }
}
