import express from "express";
import cors from "cors";
import productRoutes from "./routes/product.routes";
import categoryRoutes from "./routes/category.routes";
import brandRoutes from "./routes/brand.routes";
import authRoutes from "./routes/auth.routes";
import cartRoutes from "./routes/cart.routes";
import orderRoutes from "./routes/order.routes";
import paymentRoutes from "./routes/payment.routes";
import adminRoutes from "./routes/admin.routes";
import accountRoutes from "./routes/account.routes";
import chatRoutes from "./routes/chat.routes";
import newsRoutes from "./routes/news.routes";
import errorMiddleware from "./middlewares/error.middleware";
import { pool } from "./config/database";
import path from "node:path";

const app = express();
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",").map((item) => item.trim()).filter(Boolean);

const isLocalLanOrigin = (origin: string) =>
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/i.test(origin);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || (process.env.NODE_ENV !== "production" && isLocalLanOrigin(origin))) {
        callback(null, true);
        return;
      }
      callback(new Error("CORS origin not allowed"));
    },
    credentials: false,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use("/uploads", express.static(path.resolve(__dirname, "../uploads"), { maxAge: "7d", immutable: true }));

app.get("/api/health", async (_req, res) => {
  try {
    await pool.request().query("SELECT 1 AS connected");
    res.json({ success: true, message: "IFM Shop API và MySQL đang hoạt động." });
  } catch {
    res.status(503).json({ success: false, message: "Backend đang chạy nhưng không kết nối được MySQL." });
  }
});
app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/brands", brandRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/account", accountRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/admin", adminRoutes);

app.use((_req, res) => {
  res.status(404).json({ success: false, data: null, message: "Không tìm thấy API được yêu cầu." });
});
app.use(errorMiddleware);

export default app;
