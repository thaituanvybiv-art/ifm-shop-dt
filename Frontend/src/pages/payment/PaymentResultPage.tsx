import { Link, useSearchParams } from "react-router-dom";
import MainLayout from "../../layouts/MainLayout";
export default function PaymentResultPage() {
  const [params] = useSearchParams();
  const status = params.get("status") || "pending";
  const message = status === "success" ? "Thanh toán đã được xác nhận." : status === "failed" ? "Thanh toán không thành công." : "Đơn hàng đang chờ xác nhận thanh toán.";
  return <MainLayout><div className="container py-5"><div className="row justify-content-center"><div className="col-12 col-md-7"><div className="card border-0 shadow-sm text-center"><div className="card-body p-5"><i className={`bi ${status === "success" ? "bi-check-circle text-success" : status === "failed" ? "bi-x-circle text-danger" : "bi-clock-history text-warning"} display-3`} /><h1 className="h3 fw-bold mt-3">Kết quả thanh toán</h1><p className="text-secondary">{message}</p><p className="small text-muted">IFM hiện chưa tích hợp cổng thanh toán tự động; trạng thái thực tế do Backend/cửa hàng cập nhật.</p><Link to="/orders" className="btn btn-primary">Xem đơn hàng</Link></div></div></div></div></div></MainLayout>;
}
