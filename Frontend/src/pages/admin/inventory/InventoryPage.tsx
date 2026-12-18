import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, Button, Card, Col, Form, InputGroup, Modal, Placeholder, Row, Spinner, Table } from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { AdminEmptyState, AdminStat, StatusBadge } from "../../../components/admin/AdminUI";
import {
  adjustAdminInventory,
  getAdminInventory,
  getAdminInventoryTransactions,
} from "../../../services/adminService";

interface StockRow {
  id: number;
  product_id: number;
  product_name: string;
  brand_name: string;
  variant_name: string;
  sku: string;
  stock: number;
  status: string;
}

interface InventoryTx {
  id: number;
  transaction_type: string;
  quantity_change: number;
  reference_type: string | null;
  reference_id: number | null;
  note: string | null;
  created_at: string;
  product_id: number;
  product_name: string;
  brand_name: string;
  sku: string;
  variant_name: string | null;
  created_by: string | null;
}

type InventoryTab = "stock" | "history";
type StockLevelFilter = "all" | "healthy" | "low" | "out";
type StockSort = "stock_asc" | "stock_desc" | "name_asc";

const LOW_STOCK_THRESHOLD = 5;

const TX_LABELS: Record<string, { label: string; tone: string }> = {
  adjustment: { label: "Điều chỉnh thủ công", tone: "primary" },
  receipt: { label: "Nhập kho", tone: "success" },
  sale: { label: "Bán hàng", tone: "warning" },
  reserve: { label: "Giữ hàng đặt đơn", tone: "warning" },
  release: { label: "Hoàn tồn hủy đơn", tone: "info" },
  handover: { label: "Bàn giao vận chuyển", tone: "secondary" },
};

function formatDateTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function InventoryPage() {
  const [rows, setRows] = useState<StockRow[]>([]);
  const [history, setHistory] = useState<InventoryTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<InventoryTab>("stock");
  const [levelFilter, setLevelFilter] = useState<StockLevelFilter>("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [txTypeFilter, setTxTypeFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<StockSort>("stock_asc");

  // Adjust Modal
  const [adjusting, setAdjusting] = useState<StockRow | null>(null);
  const [adjustment, setAdjustment] = useState("1");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getAdminInventory(), getAdminInventoryTransactions()])
      .then(([data, transactions]) => {
        if (cancelled) return;
        setRows(
          data.map((r: Record<string, unknown>) => ({
            id: Number(r.id),
            product_id: Number(r.product_id ?? 0),
            product_name: String(r.product_name ?? ""),
            brand_name: String(r.brand_name ?? "Khác"),
            variant_name: String(r.variant_name ?? ""),
            sku: String(r.sku ?? ""),
            stock: Number(r.stock_quantity ?? 0),
            status: String(r.status ?? "active"),
          })),
        );
        setHistory(
          transactions.map((t: Record<string, unknown>) => ({
            id: Number(t.id),
            transaction_type: String(t.transaction_type ?? "adjustment"),
            quantity_change: Number(t.quantity_change ?? 0),
            reference_type: t.reference_type ? String(t.reference_type) : null,
            reference_id: t.reference_id ? Number(t.reference_id) : null,
            note: t.note ? String(t.note) : null,
            created_at: String(t.created_at ?? ""),
            product_id: Number(t.product_id ?? 0),
            product_name: String(t.product_name ?? ""),
            brand_name: String(t.brand_name ?? "Khác"),
            sku: String(t.sku ?? ""),
            variant_name: t.variant_name ? String(t.variant_name) : null,
            created_by: t.created_by ? String(t.created_by) : null,
          })),
        );
        setError("");
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Không tải được dữ liệu tồn kho.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  function refreshInventory() {
    setLoading(true);
    setError("");
    setReloadTick((t) => t + 1);
  }

  function resetFilters() {
    setLevelFilter("all");
    setBrandFilter("all");
    setProductFilter("all");
    setTxTypeFilter("all");
    setQuery("");
    setSortBy("stock_asc");
  }

  function handleSelectBrand(nextBrand: string) {
    setBrandFilter(nextBrand);
    setProductFilter("all");
  }

  function openAdjustModal(row: StockRow) {
    setAdjusting(row);
    setAdjustment("5");
    setNote("");
  }

  async function handleSaveAdjust(event: FormEvent) {
    event.preventDefault();
    if (!adjusting) return;
    const delta = Number(adjustment);
    if (!Number.isSafeInteger(delta) || delta === 0 || adjusting.stock + delta < 0) {
      setError("Số lượng điều chỉnh phải là số nguyên khác 0 và không làm tồn kho nhỏ hơn 0.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await adjustAdminInventory(adjusting.id, delta, note.trim() || "Điều chỉnh tồn kho");
      setNotice(
        `Đã ${delta > 0 ? "cộng" : "trừ"} ${Math.abs(delta)} máy cho “${adjusting.product_name}” (${adjusting.sku}).`,
      );
      setAdjusting(null);
      setNote("");
      refreshInventory();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không cập nhật được tồn kho.");
    } finally {
      setSaving(false);
    }
  }

  const stats = useMemo(() => {
    const totalSkus = rows.length;
    const totalUnits = rows.reduce((sum, r) => sum + r.stock, 0);
    const low = rows.filter((r) => r.stock > 0 && r.stock <= LOW_STOCK_THRESHOLD).length;
    const out = rows.filter((r) => r.stock <= 0).length;
    const healthy = totalSkus - low - out;
    return { totalSkus, totalUnits, low, out, healthy };
  }, [rows]);

  const brandStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) {
      map.set(r.brand_name, (map.get(r.brand_name) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [rows]);

  const phoneOptions = useMemo(() => {
    const names = new Set<string>();
    for (const r of rows) {
      if (brandFilter !== "all" && r.brand_name !== brandFilter) continue;
      if (r.product_name) names.add(r.product_name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, "vi"));
  }, [rows, brandFilter]);

  const hasActiveFilter =
    levelFilter !== "all" ||
    brandFilter !== "all" ||
    productFilter !== "all" ||
    txTypeFilter !== "all" ||
    query.trim() !== "" ||
    sortBy !== "stock_asc";

  const visibleStock = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("vi");
    const filtered = rows.filter((r) => {
      if (brandFilter !== "all" && r.brand_name !== brandFilter) return false;
      if (productFilter !== "all" && r.product_name !== productFilter) return false;
      if (levelFilter === "healthy" && r.stock <= LOW_STOCK_THRESHOLD) return false;
      if (levelFilter === "low" && (r.stock <= 0 || r.stock > LOW_STOCK_THRESHOLD)) return false;
      if (levelFilter === "out" && r.stock > 0) return false;
      if (q) {
        const hay = `${r.product_name} ${r.brand_name} ${r.variant_name} ${r.sku}`.toLocaleLowerCase("vi");
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "stock_desc") return b.stock - a.stock;
      if (sortBy === "name_asc") return a.product_name.localeCompare(b.product_name, "vi");
      return a.stock - b.stock;
    });
  }, [rows, brandFilter, productFilter, levelFilter, query, sortBy]);

  const visibleHistory = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("vi");
    return history
      .filter((t) => {
        if (brandFilter !== "all" && t.brand_name !== brandFilter) return false;
        if (productFilter !== "all" && t.product_name !== productFilter) return false;
        if (txTypeFilter !== "all" && t.transaction_type !== txTypeFilter) return false;
        if (q) {
          const hay = `${t.product_name} ${t.brand_name} ${t.variant_name ?? ""} ${t.sku} ${t.note ?? ""} ${t.created_by ?? ""}`.toLocaleLowerCase("vi");
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, 120);
  }, [history, brandFilter, productFilter, txTypeFilter, query]);

  const previewNextStock = adjusting ? adjusting.stock + (Number.isSafeInteger(Number(adjustment)) ? Number(adjustment) : 0) : 0;

  return (
    <AdminLayout title="Quản lý tồn kho">
      {/* HERO BANNER */}
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Badge pill bg="primary" className="px-3 py-2">
                <i className="bi bi-boxes me-1" aria-hidden="true" />
                {stats.totalSkus} biến thể SKU
              </Badge>
              {stats.low > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 bg-transparent"
                  onClick={() => {
                    setActiveTab("stock");
                    setLevelFilter("low");
                  }}
                >
                  <Badge pill bg="warning" text="dark" className="px-3 py-2">
                    <i className="bi bi-exclamation-triangle me-1" aria-hidden="true" />
                    {stats.low} SKU sắp hết (≤ {LOW_STOCK_THRESHOLD})
                  </Badge>
                </button>
              )}
              {stats.out > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 bg-transparent"
                  onClick={() => {
                    setActiveTab("stock");
                    setLevelFilter("out");
                  }}
                >
                  <Badge pill bg="danger" className="px-3 py-2">
                    <i className="bi bi-x-circle me-1" aria-hidden="true" />
                    {stats.out} SKU hết hàng
                  </Badge>
                </button>
              )}
            </div>
            <h2 className="admin-hero-title mb-1">Tồn kho điện thoại</h2>
            <p className="text-secondary mb-0">
              Theo dõi tồn kho từng phiên bản điện thoại, điều chỉnh số lượng nhanh và rà soát sổ biến động kho.
            </p>
          </Col>

          <Col xs={12} lg="auto">
            <div className="d-flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline-secondary"
                className="apple-btn-pill px-3"
                disabled={loading}
                onClick={refreshInventory}
              >
                <i className={`bi ${loading ? "bi-hourglass-split" : "bi-arrow-clockwise"} me-2`} aria-hidden="true" />
                Làm mới
              </Button>
              <Link to="/admin/stocktakes" className="btn btn-primary apple-btn-pill px-4">
                <i className="bi bi-clipboard-check me-2" aria-hidden="true" />
                Mở kiểm kê kho
              </Link>
            </div>
          </Col>
        </Row>
      </section>

      {/* KPI STRIP */}
      <Row className="g-3 mb-4">
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng biến thể SKU"
            value={loading ? "…" : stats.totalSkus}
            icon="bi-boxes"
            tone="primary"
            note={`${stats.healthy} SKU tồn ổn định`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng máy trong kho"
            value={loading ? "…" : stats.totalUnits.toLocaleString("vi-VN")}
            icon="bi-phone"
            tone="info"
            note="Tổng cộng tất cả biến thể"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Sắp hết hàng"
            value={loading ? "…" : stats.low}
            icon="bi-exclamation-triangle"
            tone="warning"
            note={`Tồn từ 1 – ${LOW_STOCK_THRESHOLD} máy`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Hết hàng"
            value={loading ? "…" : stats.out}
            icon="bi-x-circle"
            tone="danger"
            note="Cần bổ sung tồn kho"
          />
        </Col>
      </Row>

      {/* FILTER BAR */}
      <section className="admin-filter-bar mb-4" aria-label="Bộ lọc tồn kho">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3 pb-3 border-bottom">
          <div className="admin-segmented" role="tablist" aria-label="Chuyển chế độ xem tồn kho">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "stock"}
              className={`admin-segmented-btn ${activeTab === "stock" ? "is-active" : ""}`}
              onClick={() => setActiveTab("stock")}
            >
              <i className="bi bi-boxes me-1" aria-hidden="true" />
              Tồn kho biến thể ({rows.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "history"}
              className={`admin-segmented-btn ${activeTab === "history" ? "is-active" : ""}`}
              onClick={() => setActiveTab("history")}
            >
              <i className="bi bi-clock-history me-1" aria-hidden="true" />
              Lịch sử biến động ({history.length})
            </button>
          </div>

          {activeTab === "stock" && (
            <div className="d-flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: "Tất cả", count: stats.totalSkus },
                  { id: "healthy", label: "Ổn định", count: stats.healthy },
                  { id: "low", label: "Sắp hết", count: stats.low },
                  { id: "out", label: "Hết hàng", count: stats.out },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`btn btn-sm apple-btn-pill px-3 ${levelFilter === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
                  onClick={() => setLevelFilter(tab.id)}
                >
                  {tab.label} <span className="ms-1 opacity-75">{tab.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Brand Quick Pills */}
        {brandStats.length > 0 && (
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3 pb-3 border-bottom">
            <span className="small fw-semibold text-secondary me-1">
              <i className="bi bi-award me-1" aria-hidden="true" />
              Hãng điện thoại:
            </span>
            <button
              type="button"
              className={`btn btn-sm apple-btn-pill px-3 ${brandFilter === "all" ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => handleSelectBrand("all")}
            >
              Tất cả <span className="ms-1 opacity-75">{rows.length}</span>
            </button>
            {brandStats.map((brand) => (
              <button
                key={brand.name}
                type="button"
                className={`btn btn-sm apple-btn-pill px-3 ${brandFilter === brand.name ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => handleSelectBrand(brand.name)}
              >
                {brand.name} <span className="ms-1 opacity-75">{brand.count}</span>
              </button>
            ))}
          </div>
        )}

        <Row className="g-3 align-items-end">
          <Col xs={12} lg={4}>
            <Form.Label htmlFor="inv-search" className="small fw-semibold text-secondary mb-1">
              Tìm kiếm
            </Form.Label>
            <InputGroup size="sm">
              <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                <i className="bi bi-search" aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                id="inv-search"
                type="search"
                placeholder={activeTab === "stock" ? "Tìm tên điện thoại, phiên bản hoặc mã SKU..." : "Tìm sản phẩm, SKU, người thực hiện, ghi chú..."}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="border-start-0"
              />
            </InputGroup>
          </Col>

          <Col xs={12} md={6} lg={3}>
            <Form.Label htmlFor="inv-phone" className="small fw-semibold text-secondary mb-1">
              Điện thoại
            </Form.Label>
            <Form.Select
              id="inv-phone"
              size="sm"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
            >
              <option value="all">
                {brandFilter === "all" ? "Tất cả điện thoại" : `Tất cả máy ${brandFilter} (${phoneOptions.length})`}
              </option>
              {phoneOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Form.Select>
          </Col>

          {activeTab === "stock" ? (
            <Col xs={12} md={6} lg={3}>
              <Form.Label htmlFor="inv-sort" className="small fw-semibold text-secondary mb-1">
                Sắp xếp
              </Form.Label>
              <Form.Select
                id="inv-sort"
                size="sm"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as StockSort)}
              >
                <option value="stock_asc">Tồn kho thấp → cao</option>
                <option value="stock_desc">Tồn kho cao → thấp</option>
                <option value="name_asc">Tên điện thoại A → Z</option>
              </Form.Select>
            </Col>
          ) : (
            <Col xs={12} md={6} lg={3}>
              <Form.Label htmlFor="inv-tx-type" className="small fw-semibold text-secondary mb-1">
                Loại biến động
              </Form.Label>
              <Form.Select
                id="inv-tx-type"
                size="sm"
                value={txTypeFilter}
                onChange={(e) => setTxTypeFilter(e.target.value)}
              >
                <option value="all">Tất cả giao dịch</option>
                <option value="adjustment">Điều chỉnh thủ công</option>
                <option value="release">Hoàn tồn hủy đơn</option>
                <option value="receipt">Nhập kho</option>
              </Form.Select>
            </Col>
          )}

          {hasActiveFilter && (
            <Col xs={12} lg={2} className="text-lg-end">
              <Button
                type="button"
                size="sm"
                variant="outline-secondary"
                className="apple-btn-pill px-3"
                onClick={resetFilters}
              >
                <i className="bi bi-x-lg me-1" aria-hidden="true" />
                Đặt lại
              </Button>
            </Col>
          )}
        </Row>
      </section>

      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice("")} className="rounded-4 mb-4">
          <i className="bi bi-check-circle me-2" aria-hidden="true" />
          {notice}
        </Alert>
      )}
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="rounded-4 mb-4">
          <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
          {error}
        </Alert>
      )}

      {/* MAIN CONTENT CARD */}
      <Card className="admin-panel">
        <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h3 className="h6 fw-bold mb-1">
              {activeTab === "stock" ? "Tồn kho theo từng phiên bản" : "Sổ biến động tồn kho"}
            </h3>
            <small className="text-secondary">
              {activeTab === "stock"
                ? "Ưu tiên hiển thị các mẫu có tồn kho thấp để bạn dễ dàng bổ sung kịp thời."
                : "Ghi nhận tự động mọi điều chỉnh thủ công, kiểm kê và đơn hàng."}
            </small>
          </div>
          <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
            {activeTab === "stock" ? `${visibleStock.length} SKU` : `${visibleHistory.length} giao dịch`}
          </Badge>
        </Card.Header>

        {loading ? (
          <Card.Body className="p-4">
            <Placeholder animation="glow">
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 48 }} />
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 48 }} />
              <Placeholder xs={10} className="rounded" style={{ height: 48 }} />
            </Placeholder>
          </Card.Body>
        ) : activeTab === "stock" ? (
          visibleStock.length === 0 ? (
            <AdminEmptyState
              icon="bi-boxes"
              title="Không có biến thể phù hợp"
              description="Thử thay đổi bộ lọc mức tồn kho hoặc từ khóa tìm kiếm."
            />
          ) : (
            <div className="table-responsive">
              <Table hover className="admin-table mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="ps-4">Điện thoại & Phiên bản</th>
                    <th>Hãng</th>
                    <th>Mã SKU</th>
                    <th className="text-end">Tồn hiện tại</th>
                    <th className="text-center">Tình trạng</th>
                    <th className="pe-4 text-end">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStock.map((row) => {
                    const statusKey = row.stock <= 0 ? "inactive" : row.stock <= LOW_STOCK_THRESHOLD ? "low" : "active";
                    const statusLabel = row.stock <= 0 ? "Hết hàng" : row.stock <= LOW_STOCK_THRESHOLD ? "Sắp hết" : "Ổn định";
                    return (
                      <tr key={row.id} className="admin-order-row">
                        <td className="ps-4">
                          <div className="fw-semibold">{row.product_name}</div>
                          {row.variant_name && <small className="text-secondary">{row.variant_name}</small>}
                        </td>
                        <td>
                          <Badge bg="secondary-subtle" text="secondary" pill className="px-2 py-1 fw-medium">
                            {row.brand_name}
                          </Badge>
                        </td>
                        <td>
                          <code className="small">{row.sku}</code>
                        </td>
                        <td className="text-end admin-money fs-6">{row.stock}</td>
                        <td className="text-center">
                          <StatusBadge status={statusKey} label={statusLabel} />
                        </td>
                        <td className="pe-4 text-end">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline-primary"
                            className="apple-btn-pill px-3"
                            onClick={() => openAdjustModal(row)}
                          >
                            <i className="bi bi-sliders me-1" aria-hidden="true" />
                            Điều chỉnh
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          )
        ) : visibleHistory.length === 0 ? (
          <AdminEmptyState
            icon="bi-clock-history"
            title="Chưa có biến động tồn kho phù hợp"
            description="Lịch sử điều chỉnh, kiểm kê và đơn hàng sẽ xuất hiện tại đây."
          />
        ) : (
          <div className="table-responsive">
            <Table hover className="admin-table mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Thời gian</th>
                  <th>Sản phẩm / SKU</th>
                  <th>Loại biến động</th>
                  <th className="text-end">Thay đổi</th>
                  <th>Người thực hiện</th>
                  <th className="pe-4">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {visibleHistory.map((tx) => {
                  const meta = TX_LABELS[tx.transaction_type] ?? { label: tx.transaction_type, tone: "secondary" };
                  return (
                    <tr key={tx.id} className="admin-order-row">
                      <td className="ps-4 small text-secondary text-nowrap">
                        {formatDateTime(tx.created_at)}
                      </td>
                      <td>
                        <div className="fw-semibold small">{tx.product_name}</div>
                        <small className="text-secondary">
                          {tx.variant_name ? `${tx.variant_name} · ` : ""}
                          {tx.sku}
                        </small>
                      </td>
                      <td>
                        <Badge bg={`${meta.tone}-subtle`} text={meta.tone} pill className="px-3 py-2">
                          {meta.label}
                        </Badge>
                      </td>
                      <td className="text-end admin-money text-nowrap">
                        <span className={tx.quantity_change > 0 ? "text-success" : tx.quantity_change < 0 ? "text-danger" : "text-secondary"}>
                          {tx.quantity_change > 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                        </span>
                      </td>
                      <td className="small">{tx.created_by || "Hệ thống"}</td>
                      <td className="pe-4 small text-secondary">{tx.note || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {/* QUICK ADJUST MODAL */}
      <Modal
        show={Boolean(adjusting)}
        onHide={() => {
          if (!saving) setAdjusting(null);
        }}
        centered
      >
        <Form onSubmit={handleSaveAdjust}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title className="h6 fw-bold">
              <i className="bi bi-sliders text-primary me-2" aria-hidden="true" />
              Điều chỉnh tồn kho nhanh
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {adjusting && (
              <div className="d-grid gap-3">
                <div className="p-3 rounded-4 border" style={{ background: "var(--admin-elevated)" }}>
                  <div className="fw-semibold">{adjusting.product_name}</div>
                  <small className="text-secondary d-block mb-2">
                    {adjusting.variant_name ? `${adjusting.variant_name} · ` : ""}
                    {adjusting.sku}
                  </small>
                  <div className="d-flex align-items-center justify-content-between pt-2 border-top small">
                    <span>
                      Tồn hiện tại: <strong className="admin-money">{adjusting.stock}</strong>
                    </span>
                    <span>
                      Sau điều chỉnh:{" "}
                      <strong className={`admin-money ${previewNextStock < 0 ? "text-danger" : "text-primary"}`}>
                        {previewNextStock}
                      </strong>
                    </span>
                  </div>
                </div>

                <div>
                  <Form.Label htmlFor="adj-delta" className="small fw-semibold">
                    Số lượng thay đổi (+/-)
                  </Form.Label>
                  <Form.Control
                    id="adj-delta"
                    type="number"
                    step="1"
                    required
                    value={adjustment}
                    onChange={(e) => setAdjustment(e.target.value)}
                  />
                  <div className="d-flex flex-wrap gap-1 mt-2">
                    {[-5, -1, 1, 5, 10, 20].map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        variant={Number(adjustment) === preset ? "primary" : "outline-secondary"}
                        className="apple-btn-pill px-3 py-0"
                        onClick={() => setAdjustment(String(preset))}
                      >
                        {preset > 0 ? `+${preset}` : preset}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <Form.Label htmlFor="adj-note" className="small fw-semibold">
                    Ghi chú lý do
                  </Form.Label>
                  <Form.Control
                    id="adj-note"
                    placeholder="Ví dụ: Bổ sung hàng mới, điều chỉnh sai lệch..."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              disabled={saving}
              onClick={() => setAdjusting(null)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="apple-btn-pill px-4"
              disabled={saving || previewNextStock < 0}
            >
              {saving ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Đang lưu...
                </>
              ) : (
                "Lưu điều chỉnh"
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </AdminLayout>
  );
}
