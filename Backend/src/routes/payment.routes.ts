import { Router } from "express";
const router = Router();
// These are the payment methods currently supported by the user-facing checkout.
// Online payment gateway integration is intentionally not simulated.
router.get("/methods", (_req, res) => {
  res.json({
    success: true,
    data: [
      { code: "cod", name: "Thanh toán khi nhận hàng (COD)", description: "Thanh toán cho đơn vị giao hàng khi nhận hàng.", enabled: true },
      { code: "bank_transfer", name: "Chuyển khoản ngân hàng", description: "Đơn hàng sẽ chờ cửa hàng xác nhận chuyển khoản.", enabled: true },
    ],
  });
});
export default router;
