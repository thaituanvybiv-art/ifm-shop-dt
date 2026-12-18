import { useState } from "react";
import { Badge, Card } from "react-bootstrap";

export interface TimeSeriesPoint {
  label: string;
  revenue: number;
  orders: number;
  visits: number;
}

export interface BarChartItem {
  label: string;
  value: number;
  sublabel?: string;
}

export interface DonutChartItem {
  key: string;
  label: string;
  value: number;
  color: string;
}

function formatShortVnd(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} tỷ`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return `${Math.round(value)}`;
}

function formatFullVnd(value: number): string {
  return `${Math.round(value).toLocaleString("vi-VN")} ₫`;
}

/* ==========================================================================
   1. LINE / AREA CHART — Revenue & Traffic Trend
   ========================================================================== */
export function RevenueTrendChart({
  data,
  metric,
  onMetricChange,
}: {
  data: TimeSeriesPoint[];
  metric: "revenue" | "orders" | "visits";
  onMetricChange: (next: "revenue" | "orders" | "visits") => void;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 620;
  const height = 240;
  const pad = { top: 20, right: 18, bottom: 34, left: 54 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const values = data.map((d) => d[metric]);
  const maxVal = Math.max(...values, 1);
  const gridSteps = 4;

  const points = data.map((item, idx) => {
    const x = data.length <= 1 ? pad.left + innerW / 2 : pad.left + (idx / (data.length - 1)) * innerW;
    const y = pad.top + innerH - (item[metric] / maxVal) * innerH;
    return { x, y, item };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + innerH).toFixed(1)} Z`
      : "";

  const activePoint = hoverIdx !== null && points[hoverIdx] ? points[hoverIdx] : null;
  const strokeColor = metric === "revenue" ? "var(--admin-accent)" : metric === "orders" ? "#198754" : "#8b5cf6";

  const formatY = (val: number) => (metric === "revenue" ? formatShortVnd(val) : `${Math.round(val)}`);
  const formatVal = (val: number) =>
    metric === "revenue" ? formatFullVnd(val) : metric === "orders" ? `${val} đơn` : `${val.toLocaleString("vi-VN")} lượt`;

  return (
    <Card className="admin-panel h-100">
      <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h3 className="h6 fw-bold mb-1">Biểu đồ đường — Xu hướng theo thời gian</h3>
          <small className="text-secondary">
            {activePoint
              ? `${activePoint.item.label}: ${formatVal(activePoint.item[metric])} • ${activePoint.item.orders} đơn • ${activePoint.item.visits.toLocaleString("vi-VN")} lượt truy cập`
              : "Di chuột vào từng mốc thời gian để xem chi tiết"}
          </small>
        </div>

        <div className="admin-segmented" role="group" aria-label="Chọn chỉ số biểu đồ đường">
          {(
            [
              { id: "revenue", label: "Doanh thu" },
              { id: "orders", label: "Đơn hàng" },
              { id: "visits", label: "Truy cập" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`admin-segmented-btn ${metric === tab.id ? "is-active" : ""}`}
              onClick={() => onMetricChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </Card.Header>

      <Card.Body className="p-3 p-md-4 pt-2">
        {data.length === 0 ? (
          <div className="text-center text-secondary py-5 small">Chưa có dữ liệu trong khoảng thời gian đã chọn.</div>
        ) : (
          <div className="admin-chart-wrap">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="admin-chart-svg"
              role="img"
              aria-label="Biểu đồ đường xu hướng doanh thu và đơn hàng"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="adminLineAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.26" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal gridlines + Y labels */}
              {Array.from({ length: gridSteps + 1 }).map((_, idx) => {
                const ratio = idx / gridSteps;
                const y = pad.top + innerH - ratio * innerH;
                const labelVal = maxVal * ratio;
                return (
                  <g key={idx}>
                    <line
                      x1={pad.left}
                      y1={y}
                      x2={width - pad.right}
                      y2={y}
                      className="admin-chart-grid"
                    />
                    <text x={pad.left - 8} y={y + 4} textAnchor="end" className="admin-chart-axis">
                      {formatY(labelVal)}
                    </text>
                  </g>
                );
              })}

              {/* Area + Line */}
              <path d={areaPath} fill="url(#adminLineAreaFill)" />
              <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />

              {/* Vertical hover guide */}
              {activePoint && (
                <line
                  x1={activePoint.x}
                  y1={pad.top}
                  x2={activePoint.x}
                  y2={pad.top + innerH}
                  stroke={strokeColor}
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                  opacity="0.55"
                />
              )}

              {/* Data points + X labels + hover hit zones */}
              {points.map((pt, idx) => {
                const isHovered = hoverIdx === idx;
                const showLabel = data.length <= 8 || idx === 0 || idx === data.length - 1 || idx % Math.ceil(data.length / 6) === 0;
                const hitW = innerW / Math.max(data.length, 1);
                return (
                  <g key={pt.item.label} onMouseEnter={() => setHoverIdx(idx)} style={{ cursor: "pointer" }}>
                    <rect
                      x={pt.x - hitW / 2}
                      y={pad.top}
                      width={hitW}
                      height={innerH}
                      fill="transparent"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 5.5 : 3.5}
                      fill="var(--admin-surface)"
                      stroke={strokeColor}
                      strokeWidth={isHovered ? 3 : 2.2}
                    />
                    {showLabel && (
                      <text x={pt.x} y={height - 10} textAnchor="middle" className="admin-chart-axis">
                        {pt.item.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

/* ==========================================================================
   2. BAR CHART — Brand / Category Comparison
   ========================================================================== */
export function BrandComparisonBarChart({
  title,
  subtitle,
  items,
  unit = "SP",
}: {
  title: string;
  subtitle: string;
  items: BarChartItem[];
  unit?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxVal = Math.max(...items.map((i) => i.value), 1);

  return (
    <Card className="admin-panel h-100">
      <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h3 className="h6 fw-bold mb-1">{title}</h3>
          <small className="text-secondary">{subtitle}</small>
        </div>
        <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
          Top {items.length}
        </Badge>
      </Card.Header>

      <Card.Body className="p-4 pt-3">
        {items.length === 0 ? (
          <div className="text-center text-secondary py-5 small">Không có dữ liệu phù hợp bộ lọc.</div>
        ) : (
          <div className="d-grid gap-3">
            {items.map((item, idx) => {
              const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
              const isHovered = hoverIdx === idx;
              return (
                <div
                  key={item.label}
                  className={`admin-bar-row ${isHovered ? "is-hovered" : ""}`}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                >
                  <div className="d-flex justify-content-between align-items-baseline gap-2 mb-1">
                    <span className="fw-semibold small text-truncate">{item.label}</span>
                    <span className="small text-secondary admin-money">
                      <strong className="text-body">{item.value.toLocaleString("vi-VN")}</strong> {unit}
                      {item.sublabel ? ` • ${item.sublabel}` : ""}
                    </span>
                  </div>
                  <div className="admin-bar-track" role="progressbar" aria-valuenow={item.value} aria-valuemin={0} aria-valuemax={maxVal}>
                    <div className="admin-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card.Body>
    </Card>
  );
}

/* ==========================================================================
   3. DONUT CHART — Order Status Distribution
   ========================================================================== */
export function StatusDonutChart({
  title,
  subtitle,
  items,
  centerLabel,
}: {
  title: string;
  subtitle: string;
  items: DonutChartItem[];
  centerLabel: string;
}) {
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const total = items.reduce((sum, item) => sum + item.value, 0);

  const size = 152;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = items
    .filter((item) => item.value > 0)
    .reduce<Array<DonutChartItem & { dashLength: number; dashOffset: number; percent: number }>>((acc, item) => {
      const prevLength = acc.reduce((sum, s) => sum + s.dashLength, 0);
      const ratio = total > 0 ? item.value / total : 0;
      const dashLength = ratio * circumference;
      acc.push({
        ...item,
        dashLength,
        dashOffset: -prevLength,
        percent: Math.round(ratio * 100),
      });
      return acc;
    }, []);

  const activeItem = segments.find((s) => s.key === hoverKey) ?? null;

  return (
    <Card className="admin-panel h-100">
      <Card.Header className="p-4">
        <h3 className="h6 fw-bold mb-1">{title}</h3>
        <small className="text-secondary">{subtitle}</small>
      </Card.Header>

      <Card.Body className="p-4 pt-3 d-flex flex-column justify-content-between gap-3">
        <div className="d-flex flex-column flex-sm-row align-items-center gap-3">
          <div className="admin-donut-wrap flex-shrink-0">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={title}>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                className="admin-donut-track"
                strokeWidth={stroke}
              />
              {segments.map((seg) => {
                const isActive = hoverKey === seg.key;
                return (
                  <circle
                    key={seg.key}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isActive ? stroke + 4 : stroke}
                    strokeDasharray={`${Math.max(seg.dashLength - 2, 0)} ${circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                    style={{ transition: "stroke-width 0.2s ease, opacity 0.2s ease", opacity: hoverKey && !isActive ? 0.45 : 1, cursor: "pointer" }}
                    onMouseEnter={() => setHoverKey(seg.key)}
                    onMouseLeave={() => setHoverKey(null)}
                  />
                );
              })}
            </svg>
            <div className="admin-donut-center">
              <strong className="admin-donut-total">
                {activeItem ? `${activeItem.percent}%` : total}
              </strong>
              <span className="admin-donut-caption">
                {activeItem ? activeItem.label : centerLabel}
              </span>
            </div>
          </div>

          <div className="d-grid gap-2 flex-grow-1 w-100">
            {items.map((item) => {
              const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
              const isActive = hoverKey === item.key;
              return (
                <div
                  key={item.key}
                  className={`admin-legend-item ${isActive ? "is-active" : ""}`}
                  onMouseEnter={() => setHoverKey(item.key)}
                  onMouseLeave={() => setHoverKey(null)}
                >
                  <span className="d-flex align-items-center gap-2 min-w-0">
                    <span className="admin-legend-dot" style={{ backgroundColor: item.color }} aria-hidden="true" />
                    <span className="small text-truncate">{item.label}</span>
                  </span>
                  <span className="small admin-money flex-shrink-0">
                    <strong>{item.value}</strong> <span className="text-secondary">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </Card.Body>
    </Card>
  );
}
