import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Alert, Badge, Button, Card, Col, Form, InputGroup, Modal, Placeholder, ProgressBar, Row, Spinner, Table } from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { AdminEmptyState, AdminStat, StatusBadge } from "../../../components/admin/AdminUI";
import {
  completeAdminStocktake,
  createAdminStocktake,
  getAdminStocktakeItems,
  getAdminStocktakes,
  updateAdminStocktakeItem,
} from "../../../services/adminService";

interface StocktakeRow {
  id: number;
  code: string;
  started_at: string;
  items: number;
  expected: number;
  counted: number;
  status: string;
  notes: string | null;
}

interface StocktakeItem {
  id: number;
  product_name: string;
  variant_name: string;
  sku: string;
  system_quantity: number;
  counted_quantity: number | null;
  difference: number | null;
}

type SessionFilter = "all" | "counting" | "completed";
type ItemFilter = "all" | "uncounted" | "diff" | "matched";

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

export default function StocktakePage() {
  const [rows, setRows] = useState<StocktakeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Session list filters
  const [sessionFilter, setSessionFilter] = useState<SessionFilter>("all");
  const [sessionQuery, setSessionQuery] = useState("");

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createNote, setCreateNote] = useState("");
  const [creating, setCreating] = useState(false);

  // Active counting modal
  const [selected, setSelected] = useState<StocktakeRow | null>(null);
  const [items, setItems] = useState<StocktakeItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [draft, setDraft] = useState<Record<number, string>>({});
  const [savingItemId, setSavingItemId] = useState<number | null>(null);
  const [completing, setCompleting] = useState(false);
  const [itemQuery, setItemQuery] = useState("");
  const [itemFilter, setItemFilter] = useState<ItemFilter>("all");

  useEffect(() => {
    let cancelled = false;
    getAdminStocktakes()
      .then((data) => {
        if (cancelled) return;
        setRows(
          data.map((r: Record<string, unknown>) => ({
            id: Number(r.id),
            code: String(r.stocktake_no ?? ""),
            started_at: String(r.started_at ?? ""),
            items: Number(r.item_count ?? 0),
            expected: Number(r.system_total ?? 0),
            counted: Number(r.counted_total ?? 0),
            status: String(r.status ?? "counting"),
            notes: r.notes ? String(r.notes) : null,
          })),
        );
        setError("");
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Không tải được danh sách phiếu kiểm kê.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  function refreshStocktakes() {
    setLoading(true);
    setError("");
    setReloadTick((t) => t + 1);
  }

  async function openSession(row: StocktakeRow) {
    setSelected(row);
    setItems([]);
    setItemQuery("");
    setItemFilter("all");
    setItemsLoading(true);
    setError("");
    try {
      const values = (await getAdminStocktakeItems(row.id)) as StocktakeItem[];
      setItems(values);
      setDraft(
        Object.fromEntries(
          values
            .filter((v) => v.counted_quantity !== null)
            .map((v) => [v.id, String(v.counted_quantity)]),
        ),
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không tải được chi tiết phiếu kiểm kê.");
    } finally {
      setItemsLoading(false);
    }
  }

  async function handleCreateStocktake(event: FormEvent) {
    event.preventDefault();
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const created = await createAdminStocktake(createNote.trim() || undefined);
      setCreateOpen(false);
      setCreateNote("");
      setNotice(`Đã tạo phiếu kiểm kê ${created.stocktake_no ?? ""} và chụp số tồn hiện tại.`);
      refreshStocktakes();
      if (created?.id) {
        await openSession({
          id: Number(created.id),
          code: String(created.stocktake_no ?? `KK-${created.id}`),
          started_at: new Date().toISOString(),
          items: 0,
          expected: 0,
          counted: 0,
          status: "counting",
          notes: createNote.trim() || null,
        });
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không tạo được phiếu kiểm kê.");
    } finally {
      setCreating(false);
    }
  }

  async function saveCount(item: StocktakeItem, explicitValue?: number) {
    if (!selected) return;
    const raw = explicitValue !== undefined ? explicitValue : Number(draft[item.id]);
    if (!Number.isSafeInteger(raw) || raw < 0) {
      setError("Số thực đếm phải là số nguyên không âm.");
      return;
    }
    setSavingItemId(item.id);
    setError("");
    try {
      await updateAdminStocktakeItem(selected.id, item.id, raw);
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? { ...it, counted_quantity: raw, difference: raw - it.system_quantity }
            : it,
        ),
      );
      setDraft((prev) => ({ ...prev, [item.id]: String(raw) }));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không lưu được số thực đếm.");
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleComplete(row: StocktakeRow) {
    setCompleting(true);
    setError("");
    setNotice("");
    try {
      await completeAdminStocktake(row.id);
      setNotice(`Đã hoàn tất phiếu ${row.code} và cập nhật tồn kho theo chênh lệch thực tế.`);
      setSelected(null);
      refreshStocktakes();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không thể hoàn tất kiểm kê.");
    } finally {
      setCompleting(false);
    }
  }

  const stats = useMemo(() => {
    const total = rows.length;
    const counting = rows.filter((r) => r.status === "counting").length;
    const completed = rows.filter((r) => r.status === "completed").length;
    const totalLines = rows.reduce((sum, r) => sum + r.items, 0);
    return { total, counting, completed, totalLines };
  }, [rows]);

  const visibleSessions = useMemo(() => {
    const q = sessionQuery.trim().toLocaleLowerCase("vi");
    return rows.filter((r) => {
      if (sessionFilter !== "all" && r.status !== sessionFilter) return false;
      if (q) {
        const hay = `${r.code} ${r.notes ?? ""}`.toLocaleLowerCase("vi");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, sessionFilter, sessionQuery]);

  // Inside-modal stats & filtered items
  const itemStats = useMemo(() => {
    const total = items.length;
    const counted = items.filter((i) => i.counted_quantity !== null).length;
    const uncounted = total - counted;
    const diff = items.filter((i) => i.counted_quantity !== null && i.counted_quantity !== i.system_quantity).length;
    const matched = counted - diff;
    const progressPct = total > 0 ? Math.round((counted / total) * 100) : 0;
    return { total, counted, uncounted, diff, matched, progressPct };
  }, [items]);

  const visibleItems = useMemo(() => {
    const q = itemQuery.trim().toLocaleLowerCase("vi");
    return items.filter((it) => {
      const isCounted = it.counted_quantity !== null;
      const hasDiff = isCounted && it.counted_quantity !== it.system_quantity;
      if (itemFilter === "uncounted" && isCounted) return false;
      if (itemFilter === "diff" && !hasDiff) return false;
      if (itemFilter === "matched" && (!isCounted || hasDiff)) return false;
      if (q) {
        const hay = `${it.product_name} ${it.variant_name} ${it.sku}`.toLocaleLowerCase("vi");
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, itemFilter, itemQuery]);

  return (
    <AdminLayout title="Kiểm kê kho">
      {/* HERO BANNER */}
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Badge pill bg="primary" className="px-3 py-2">
                <i className="bi bi-clipboard-check me-1" aria-hidden="true" />
                {stats.total} phiếu kiểm kê
              </Badge>
              {stats.counting > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 bg-transparent"
                  onClick={() => setSessionFilter("counting")}
                >
                  <Badge pill bg="warning" text="dark" className="px-3 py-2">
                    <i className="bi bi-hourglass-split me-1" aria-hidden="true" />
                    {stats.counting} đang kiểm đếm
                  </Badge>
                </button>
              )}
            </div>
            <h2 className="admin-hero-title mb-1">Kiểm kê tồn kho</h2>
            <p className="text-secondary mb-0">
              Tạo đợt kiểm kê, đối chiếu số thực đếm với tồn hệ thống (hỗ trợ bấm nhanh “Khớp”) và đồng bộ chênh lệch.
            </p>
          </Col>

          <Col xs={12} lg="auto">
            <div className="d-flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline-secondary"
                className="apple-btn-pill px-3"
                disabled={loading}
                onClick={refreshStocktakes}
              >
                <i className={`bi ${loading ? "bi-hourglass-split" : "bi-arrow-clockwise"} me-2`} aria-hidden="true" />
                Làm mới
              </Button>
              <Button
                type="button"
                variant="primary"
                className="apple-btn-pill px-4"
                onClick={() => setCreateOpen(true)}
              >
                <i className="bi bi-plus-lg me-2" aria-hidden="true" />
                Tạo phiếu kiểm kê
              </Button>
            </div>
          </Col>
        </Row>
      </section>

      {/* KPI STRIP */}
      <Row className="g-3 mb-4">
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng phiếu kiểm kê"
            value={loading ? "…" : stats.total}
            icon="bi-clipboard-check"
            tone="primary"
            note="Toàn bộ lịch sử kiểm kê"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Đang kiểm đếm"
            value={loading ? "…" : stats.counting}
            icon="bi-hourglass-split"
            tone="warning"
            note="Cần hoàn tất nhập số đếm"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Đã hoàn tất"
            value={loading ? "…" : stats.completed}
            icon="bi-check2-circle"
            tone="success"
            note="Đã đồng bộ tồn kho"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng dòng SKU"
            value={loading ? "…" : stats.totalLines}
            icon="bi-list-check"
            tone="info"
            note="Trên các phiếu đã tạo"
          />
        </Col>
      </Row>

      {/* FILTER BAR */}
      <section className="admin-filter-bar mb-4" aria-label="Bộ lọc phiếu kiểm kê">
        <Row className="g-3 align-items-center justify-content-between">
          <Col xs={12} lg="auto">
            <div className="d-flex flex-wrap align-items-center gap-2">
              <span className="small fw-semibold text-secondary me-1">
                <i className="bi bi-funnel me-1" aria-hidden="true" />
                Trạng thái:
              </span>
              {(
                [
                  { id: "all", label: "Tất cả", count: stats.total },
                  { id: "counting", label: "Đang kiểm đếm", count: stats.counting },
                  { id: "completed", label: "Đã hoàn tất", count: stats.completed },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`btn btn-sm apple-btn-pill px-3 ${sessionFilter === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
                  onClick={() => setSessionFilter(tab.id)}
                >
                  {tab.label} <span className="ms-1 opacity-75">{tab.count}</span>
                </button>
              ))}
            </div>
          </Col>

          <Col xs={12} lg={4}>
            <InputGroup size="sm">
              <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                <i className="bi bi-search" aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                type="search"
                placeholder="Tìm mã phiếu kiểm kê hoặc ghi chú..."
                value={sessionQuery}
                onChange={(e) => setSessionQuery(e.target.value)}
                className="border-start-0"
              />
            </InputGroup>
          </Col>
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

      {/* SESSIONS TABLE */}
      <Card className="admin-panel">
        <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h3 className="h6 fw-bold mb-1">Danh sách phiếu kiểm kê</h3>
            <small className="text-secondary">
              Mở phiếu đang kiểm đếm để nhập số thực tế hoặc xem lại kết quả phiếu đã hoàn tất.
            </small>
          </div>
          <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
            {visibleSessions.length} phiếu
          </Badge>
        </Card.Header>

        {loading ? (
          <Card.Body className="p-4">
            <Placeholder animation="glow">
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 48 }} />
              <Placeholder xs={10} className="rounded" style={{ height: 48 }} />
            </Placeholder>
          </Card.Body>
        ) : visibleSessions.length === 0 ? (
          <AdminEmptyState
            icon="bi-clipboard-check"
            title="Chưa có phiếu kiểm kê nào"
            description="Bấm “Tạo phiếu kiểm kê” ở góc trên để chụp tồn kho hiện tại và bắt đầu đối chiếu."
          />
        ) : (
          <div className="table-responsive">
            <Table hover className="admin-table mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Mã phiếu</th>
                  <th>Ngày tạo</th>
                  <th className="text-end">Số SKU</th>
                  <th className="text-end">SL hệ thống</th>
                  <th className="text-end">SL thực đếm</th>
                  <th className="text-center">Trạng thái</th>
                  <th className="pe-4 text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleSessions.map((r) => (
                  <tr key={r.id} className="admin-order-row">
                    <td className="ps-4">
                      <div className="fw-semibold">{r.code}</div>
                      {r.notes && <small className="text-secondary">{r.notes}</small>}
                    </td>
                    <td className="small text-secondary text-nowrap">{formatDateTime(r.started_at)}</td>
                    <td className="text-end admin-money">{r.items}</td>
                    <td className="text-end admin-money">{r.expected}</td>
                    <td className="text-end admin-money">{r.counted}</td>
                    <td className="text-center">
                      <StatusBadge
                        status={r.status}
                        label={r.status === "counting" ? "Đang kiểm đếm" : "Đã hoàn tất"}
                      />
                    </td>
                    <td className="pe-4 text-end">
                      <Button
                        type="button"
                        size="sm"
                        variant={r.status === "counting" ? "primary" : "outline-secondary"}
                        className="apple-btn-pill px-3"
                        onClick={() => void openSession(r)}
                      >
                        <i className={`bi ${r.status === "counting" ? "bi-pencil-square" : "bi-eye"} me-1`} aria-hidden="true" />
                        {r.status === "counting" ? "Nhập số đếm" : "Xem kết quả"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {/* CREATE STOCKTAKE MODAL */}
      <Modal
        show={createOpen}
        onHide={() => {
          if (!creating) setCreateOpen(false);
        }}
        centered
      >
        <Form onSubmit={handleCreateStocktake}>
          <Modal.Header closeButton={!creating}>
            <Modal.Title className="h6 fw-bold">
              <i className="bi bi-clipboard-plus text-primary me-2" aria-hidden="true" />
              Tạo phiếu kiểm kê kho mới
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p className="small text-secondary mb-3">
              Hệ thống sẽ chụp số lượng tồn hiện tại của tất cả biến thể điện thoại để bạn đối chiếu với kho thực tế.
            </p>
            <Form.Label htmlFor="st-note" className="small fw-semibold">
              Ghi chú đợt kiểm kê (tùy chọn)
            </Form.Label>
            <Form.Control
              id="st-note"
              maxLength={300}
              placeholder="Ví dụ: Kiểm kê định kỳ cuối tháng..."
              value={createNote}
              onChange={(e) => setCreateNote(e.target.value)}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              disabled={creating}
              onClick={() => setCreateOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="apple-btn-pill px-4"
              disabled={creating}
            >
              {creating ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Đang tạo...
                </>
              ) : (
                "Tạo phiếu & Bắt đầu đếm"
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* COUNTING DETAIL MODAL */}
      <Modal
        show={Boolean(selected)}
        onHide={() => {
          if (!completing) setSelected(null);
        }}
        size="xl"
        centered
        scrollable
      >
        <Modal.Header closeButton={!completing}>
          <div>
            <small className="text-secondary d-block">
              Phiếu kiểm kê kho • {selected?.status === "counting" ? "Đang kiểm đếm" : "Đã hoàn tất"}
            </small>
            <Modal.Title className="h5 fw-bold mb-0">{selected?.code}</Modal.Title>
          </div>
        </Modal.Header>

        <Modal.Body className="p-4">
          {itemsLoading ? (
            <div className="text-center py-5">
              <Spinner animation="border" variant="primary" />
              <div className="text-secondary small mt-2">Đang tải danh sách kiểm đếm...</div>
            </div>
          ) : (
            <div className="d-grid gap-3">
              {/* PROGRESS BAR & SUMMARY */}
              <div className="p-3 rounded-4 border" style={{ background: "var(--admin-elevated)" }}>
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                  <span className="small fw-semibold">
                    Tiến độ kiểm đếm: <strong>{itemStats.counted} / {itemStats.total}</strong> SKU ({itemStats.progressPct}%)
                  </span>
                  <div className="d-flex flex-wrap gap-2">
                    <Badge bg="success-subtle" text="success" pill className="px-3 py-1">
                      Khớp: {itemStats.matched}
                    </Badge>
                    <Badge bg="danger-subtle" text="danger" pill className="px-3 py-1">
                      Chênh lệch: {itemStats.diff}
                    </Badge>
                    <Badge bg="secondary-subtle" text="secondary" pill className="px-3 py-1">
                      Chưa đếm: {itemStats.uncounted}
                    </Badge>
                  </div>
                </div>
                <ProgressBar
                  now={itemStats.progressPct}
                  variant={itemStats.progressPct === 100 ? "success" : "primary"}
                  style={{ height: 8, borderRadius: 999 }}
                />
              </div>

              {/* IN-MODAL FILTER BAR */}
              <Row className="g-2 align-items-center justify-content-between">
                <Col xs={12} lg="auto">
                  <div className="d-flex flex-wrap gap-1">
                    {(
                      [
                        { id: "all", label: `Tất cả (${itemStats.total})` },
                        { id: "uncounted", label: `Chưa đếm (${itemStats.uncounted})` },
                        { id: "diff", label: `Chênh lệch (${itemStats.diff})` },
                        { id: "matched", label: `Khớp (${itemStats.matched})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className={`btn btn-sm apple-btn-pill px-3 ${itemFilter === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
                        onClick={() => setItemFilter(tab.id)}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </Col>
                <Col xs={12} lg={4}>
                  <InputGroup size="sm">
                    <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                      <i className="bi bi-search" aria-hidden="true" />
                    </InputGroup.Text>
                    <Form.Control
                      type="search"
                      placeholder="Tìm sản phẩm hoặc mã SKU..."
                      value={itemQuery}
                      onChange={(e) => setItemQuery(e.target.value)}
                      className="border-start-0"
                    />
                  </InputGroup>
                </Col>
              </Row>

              {/* ITEMS TABLE */}
              <div className="table-responsive rounded-4 border">
                <Table hover className="admin-table mb-0">
                  <thead className="table-light">
                    <tr>
                      <th className="ps-3">Điện thoại & Phiên bản</th>
                      <th className="text-end">Tồn hệ thống</th>
                      <th style={{ width: 150 }}>Thực đếm</th>
                      <th className="text-center">Chênh lệch</th>
                      {selected?.status === "counting" && <th className="pe-3 text-end">Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleItems.map((it) => {
                      const isCounting = selected?.status === "counting";
                      const isSaving = savingItemId === it.id;
                      const diff = it.counted_quantity !== null ? it.counted_quantity - it.system_quantity : null;
                      return (
                        <tr key={it.id} className="admin-order-row">
                          <td className="ps-3">
                            <div className="fw-semibold small">{it.product_name}</div>
                            <small className="text-secondary">
                              {it.variant_name ? `${it.variant_name} · ` : ""}
                              <code>{it.sku}</code>
                            </small>
                          </td>
                          <td className="text-end admin-money">{it.system_quantity}</td>
                          <td>
                            <Form.Control
                              size="sm"
                              type="number"
                              min={0}
                              placeholder="Nhập SL..."
                              value={draft[it.id] ?? ""}
                              disabled={!isCounting || isSaving}
                              onChange={(e) => setDraft((prev) => ({ ...prev, [it.id]: e.target.value }))}
                            />
                          </td>
                          <td className="text-center">
                            {diff === null ? (
                              <Badge bg="secondary-subtle" text="secondary" pill className="px-2 py-1">
                                Chưa đếm
                              </Badge>
                            ) : diff === 0 ? (
                              <Badge bg="success-subtle" text="success" pill className="px-2 py-1">
                                Khớp (0)
                              </Badge>
                            ) : (
                              <Badge bg={diff > 0 ? "info-subtle" : "danger-subtle"} text={diff > 0 ? "info" : "danger"} pill className="px-2 py-1">
                                {diff > 0 ? `+${diff}` : diff}
                              </Badge>
                            )}
                          </td>
                          {isCounting && (
                            <td className="pe-3 text-end text-nowrap">
                              <div className="d-inline-flex gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline-success"
                                  className="apple-btn-pill px-2"
                                  disabled={isSaving}
                                  title="Đánh dấu thực đếm khớp với tồn hệ thống"
                                  onClick={() => void saveCount(it, it.system_quantity)}
                                >
                                  Khớp
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline-primary"
                                  className="apple-btn-pill px-3"
                                  disabled={isSaving || draft[it.id] === undefined || draft[it.id] === ""}
                                  onClick={() => void saveCount(it)}
                                >
                                  {isSaving ? <Spinner animation="border" size="sm" /> : "Lưu"}
                                </Button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {visibleItems.length === 0 && (
                      <tr>
                        <td colSpan={selected?.status === "counting" ? 5 : 4} className="text-center text-secondary py-4">
                          Không có dòng hàng phù hợp bộ lọc.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              </div>
            </div>
          )}
        </Modal.Body>

        <Modal.Footer className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <small className="text-secondary">
            {selected?.status === "counting"
              ? itemStats.uncounted > 0
                ? `Còn ${itemStats.uncounted} dòng chưa nhập số đếm trước khi hoàn tất.`
                : "Tất cả dòng đã được đếm — sẵn sàng hoàn tất và đồng bộ tồn kho."
              : "Phiếu kiểm kê này đã hoàn tất và đã cập nhật tồn kho."}
          </small>
          <div className="d-flex gap-2">
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-4"
              disabled={completing}
              onClick={() => setSelected(null)}
            >
              Đóng
            </Button>
            {selected?.status === "counting" && (
              <Button
                type="button"
                variant="primary"
                className="apple-btn-pill px-4"
                disabled={completing || itemStats.uncounted > 0}
                onClick={() => void handleComplete(selected)}
              >
                {completing ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Đang hoàn tất...
                  </>
                ) : (
                  <>
                    <i className="bi bi-check2-all me-2" aria-hidden="true" />
                    Hoàn tất & Cập nhật kho
                  </>
                )}
              </Button>
            )}
          </div>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
}
