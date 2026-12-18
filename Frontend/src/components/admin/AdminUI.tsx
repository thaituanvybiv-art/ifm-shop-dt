import type { ReactNode } from "react";

export function AdminPageTitle({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4">
      <div>
        <div className="small fw-bold text-primary text-uppercase">IFM SHOP · QUẢN TRỊ</div>
        <h2 className="h3 fw-bold mt-1 mb-1">{title}</h2>
        <p className="text-secondary mb-0">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function AdminStat({
  label,
  value,
  icon,
  tone = "primary",
  note,
}: {
  label: string;
  value: string | number;
  icon: string;
  tone?: string;
  note?: string;
}) {
  return (
    <div className="card admin-stat-card h-100">
      <div className="card-body p-3 p-md-4 d-flex align-items-center gap-3">
        <div className={`admin-stat-icon text-${tone} bg-${tone}-subtle`}>
          <i className={`bi ${icon}`} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="small text-secondary fw-medium">{label}</div>
          <div className="admin-stat-value mt-1 text-truncate">{value}</div>
          {note && <small className="text-secondary d-block mt-1">{note}</small>}
        </div>
      </div>
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  active: "success",
  inactive: "secondary",
  locked: "danger",
  returned: "secondary",
  return_requested: "warning",
  pending: "warning",
  confirmed: "primary",
  preparing: "info",
  shipping: "info",
  delivered: "success",
  cancelled: "danger",
  paid: "success",
  unpaid: "warning",
  low: "warning",
  completed: "success",
  draft: "secondary",
};

const STATUS_LABELS: Record<string, string> = {
  active: "Đang hoạt động",
  inactive: "Đã ẩn",
  locked: "Đã khóa",
  returned: "Đã trả hàng",
  return_requested: "Yêu cầu trả hàng",
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  preparing: "Đang chuẩn bị",
  shipping: "Đang giao",
  delivered: "Đã giao",
  cancelled: "Đã hủy",
  paid: "Đã thanh toán",
  unpaid: "Chưa thanh toán",
  low: "Sắp hết",
  completed: "Hoàn tất",
  draft: "Bản nháp",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const color = STATUS_STYLES[status] ?? "secondary";
  return (
    <span className={`badge rounded-pill bg-${color}-subtle text-${color} border border-${color}-subtle px-2 py-2`}>
      {label ?? STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function AdminEmptyState({
  icon = "bi-inbox",
  title,
  description,
}: {
  icon?: string;
  title: string;
  description: string;
}) {
  return (
    <div className="admin-empty-state">
      <i className={`bi ${icon}`} aria-hidden="true" />
      <h3 className="h6 fw-bold mt-3">{title}</h3>
      <p className="text-secondary mb-0">{description}</p>
    </div>
  );
}
