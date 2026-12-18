import type { ErrorRequestHandler } from "express";

const errorMiddleware: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  const candidate = error as { statusCode?: number; message?: string };
  const status = Number(candidate?.statusCode) || 500;
  if (status >= 500) console.error("Backend error:", error);
  res.status(status).json({
    success: false,
    data: null,
    message: status >= 500
      ? "Đã xảy ra lỗi máy chủ. Vui lòng thử lại sau."
      : candidate.message || "Yêu cầu không hợp lệ.",
  });
};
export default errorMiddleware;
