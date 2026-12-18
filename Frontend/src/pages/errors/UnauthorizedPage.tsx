import { Link } from "react-router-dom";
import MainLayout from "../../layouts/MainLayout";
export default function UnauthorizedPage() { return <MainLayout><div className="container py-5 text-center"><i className="bi bi-shield-lock display-1 text-warning" /><h1 className="h3 fw-bold mt-3">Bạn không có quyền truy cập</h1><p className="text-secondary">Tài khoản hiện tại không được phép mở trang này.</p><Link to="/" className="btn btn-primary">Về trang chủ</Link></div></MainLayout>; }
