import { Link } from "react-router-dom";
import MainLayout from "../../layouts/MainLayout";
export default function NotFoundPage() { return <MainLayout><div className="container text-center py-5"><i className="bi bi-signpost-split display-1 text-secondary" /><h1 className="h3 fw-bold mt-3">Không tìm thấy trang</h1><p className="text-secondary">Đường dẫn có thể không tồn tại hoặc đã thay đổi.</p><Link to="/" className="btn btn-primary">Quay về trang chủ</Link></div></MainLayout>; }
