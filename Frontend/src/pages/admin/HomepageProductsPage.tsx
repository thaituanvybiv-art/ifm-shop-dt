import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, Button, Card, Col, Form, InputGroup, Placeholder, Row, Spinner, Table } from "react-bootstrap";
import AdminLayout from "../../layouts/AdminLayout";
import { AdminEmptyState, AdminStat } from "../../components/admin/AdminUI";
import { getAdminHomepageProducts, updateAdminHomepageProduct } from "../../services/adminService";
import { resolveImageUrl } from "../../utils/imageUrl";

interface HomepageProduct {
  id: number;
  name: string;
  slug: string;
  brand_name: string | null;
  category_name: string | null;
  image_url: string | null;
  price: number;
  is_new: boolean;
  is_featured: boolean;
  featured_sort_order: number;
  discount_percent: number | string | null;
  discount_starts_at: string | null;
  discount_ends_at: string | null;
}

interface DraftRow extends Omit<HomepageProduct, "discount_percent"> {
  discount_percent: string;
  startsInput: string;
  endsInput: string;
  saving: boolean;
  dirty: boolean;
}

type TagFilter = "all" | "discount" | "featured" | "new" | "untagged" | "dirty";
type PriceFilter = "all" | "under5" | "5to10" | "10to20" | "over20";
type SortOption = "promoted" | "featured_order" | "discount_desc" | "price_asc" | "price_desc" | "name_asc";

function toLocalDateTimeInput(value: string | Date | null): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function buildQuickRange(days: number): { start: string; end: string } {
  const now = new Date();
  const end = new Date(now.getTime() + days * 86_400_000);
  return { start: toLocalDateTimeInput(now), end: toLocalDateTimeInput(end) };
}

function formatVnd(value: number): string {
  return `${Math.round(Number.isFinite(value) ? value : 0).toLocaleString("vi-VN")} ₫`;
}

function getDiscountState(row: DraftRow, nowMs: number): "none" | "active" | "scheduled" | "expired" | "incomplete" {
  const pct = Number(row.discount_percent);
  if (!row.discount_percent.trim() || !Number.isFinite(pct) || pct <= 0) return "none";
  if (!row.startsInput || !row.endsInput) return "incomplete";
  const startMs = new Date(row.startsInput).getTime();
  const endMs = new Date(row.endsInput).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return "incomplete";
  if (nowMs < startMs) return "scheduled";
  if (nowMs > endMs) return "expired";
  return "active";
}

function toDraft(p: HomepageProduct): DraftRow {
  return {
    ...p,
    is_new: Boolean(p.is_new),
    is_featured: Boolean(p.is_featured),
    featured_sort_order: Number(p.featured_sort_order ?? 0),
    discount_percent: p.discount_percent !== null && p.discount_percent !== undefined ? String(p.discount_percent) : "",
    startsInput: toLocalDateTimeInput(p.discount_starts_at),
    endsInput: toLocalDateTimeInput(p.discount_ends_at),
    saving: false,
    dirty: false,
  };
}

export default function HomepageProductsPage() {
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingAll, setSavingAll] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [referenceTime, setReferenceTime] = useState(() => Date.now());

  // Filters
  const [tagFilter, setTagFilter] = useState<TagFilter>("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("promoted");
  const [keyword, setKeyword] = useState("");

  useEffect(() => {
    let cancelled = false;
    getAdminHomepageProducts()
      .then((products) => {
        if (!cancelled) {
          setRows((products as HomepageProduct[]).map(toDraft));
          setError("");
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Không tải được danh sách sản phẩm trang chủ.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  function refreshList() {
    setLoading(true);
    setError("");
    setReferenceTime(Date.now());
    setReloadTick((t) => t + 1);
  }

  function resetFilters() {
    setTagFilter("all");
    setBrandFilter("all");
    setPriceFilter("all");
    setSortBy("promoted");
    setKeyword("");
  }

  function patchRow(id: number, change: Partial<DraftRow>, markDirty = true) {
    setRows((current) =>
      current.map((row) =>
        row.id === id
          ? { ...row, ...change, dirty: markDirty ? true : (change.dirty ?? row.dirty) }
          : row,
      ),
    );
  }

  function applyQuickDiscount(row: DraftRow, percent: number, days = 14) {
    const range = buildQuickRange(days);
    patchRow(row.id, {
      discount_percent: String(percent),
      startsInput: row.startsInput || range.start,
      endsInput: range.end,
    });
  }

  function applyQuickDuration(row: DraftRow, days: number) {
    const range = buildQuickRange(days);
    patchRow(row.id, {
      discount_percent: row.discount_percent.trim() ? row.discount_percent : "10",
      startsInput: range.start,
      endsInput: range.end,
    });
  }

  function clearDiscount(row: DraftRow) {
    patchRow(row.id, {
      discount_percent: "",
      startsInput: "",
      endsInput: "",
    });
  }

  function validateRow(row: DraftRow): {
    ok: true;
    payload: {
      is_new: boolean;
      is_featured: boolean;
      featured_sort_order: number;
      discount_percent: number | null;
      discount_starts_at: string | null;
      discount_ends_at: string | null;
    };
  } | { ok: false; message: string } {
    const rawPct = row.discount_percent.trim();
    const percent = rawPct ? Number(rawPct) : null;
    if (percent !== null && (!Number.isFinite(percent) || percent <= 0 || percent >= 100)) {
      return { ok: false, message: `“${row.name}”: mức giảm phải lớn hơn 0% và nhỏ hơn 100%.` };
    }
    const starts = percent === null ? null : new Date(row.startsInput);
    const ends = percent === null ? null : new Date(row.endsInput);
    if (
      percent !== null &&
      (!starts || !ends || Number.isNaN(starts.getTime()) || Number.isNaN(ends.getTime()) || ends <= starts)
    ) {
      return {
        ok: false,
        message: `“${row.name}”: hãy chọn thời gian bắt đầu và kết thúc hợp lệ (hoặc bấm nhanh +7/+14/+30 ngày).`,
      };
    }
    return {
      ok: true,
      payload: {
        is_new: row.is_new,
        is_featured: row.is_featured,
        featured_sort_order: Math.max(0, Math.min(9999, Number(row.featured_sort_order) || 0)),
        discount_percent: percent,
        discount_starts_at: starts?.toISOString() ?? null,
        discount_ends_at: ends?.toISOString() ?? null,
      },
    };
  }

  async function saveRow(row: DraftRow) {
    setError("");
    setNotice("");
    const check = validateRow(row);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    patchRow(row.id, { saving: true }, false);
    try {
      await updateAdminHomepageProduct(row.id, check.payload);
      patchRow(row.id, { saving: false, dirty: false }, false);
      setReferenceTime(Date.now());
      setNotice(`Đã lưu cấu hình trang chủ cho “${row.name}”.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không lưu được cài đặt.");
      patchRow(row.id, { saving: false }, false);
    }
  }

  async function saveAllDirty() {
    const dirtyRows = rows.filter((r) => r.dirty);
    if (dirtyRows.length === 0) return;
    setError("");
    setNotice("");

    for (const row of dirtyRows) {
      const check = validateRow(row);
      if (!check.ok) {
        setError(check.message);
        return;
      }
    }

    setSavingAll(true);
    let savedCount = 0;
    try {
      for (const row of dirtyRows) {
        const check = validateRow(row);
        if (!check.ok) continue;
        patchRow(row.id, { saving: true }, false);
        await updateAdminHomepageProduct(row.id, check.payload);
        patchRow(row.id, { saving: false, dirty: false }, false);
        savedCount += 1;
      }
      setReferenceTime(Date.now());
      setNotice(`Đã lưu thành công ${savedCount} sản phẩm ra trang chủ.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Có lỗi khi lưu hàng loạt.");
      setRows((current) => current.map((r) => ({ ...r, saving: false })));
    } finally {
      setSavingAll(false);
    }
  }

  // Summary counts
  const counts = useMemo(() => {
    let activeDiscount = 0;
    let anyDiscount = 0;
    let featured = 0;
    let isNew = 0;
    let untagged = 0;
    let dirty = 0;

    for (const row of rows) {
      const dState = getDiscountState(row, referenceTime);
      const hasDiscount = dState === "active" || dState === "scheduled";
      if (dState === "active") activeDiscount += 1;
      if (hasDiscount) anyDiscount += 1;
      if (row.is_featured) featured += 1;
      if (row.is_new) isNew += 1;
      if (!hasDiscount && !row.is_featured && !row.is_new) untagged += 1;
      if (row.dirty) dirty += 1;
    }

    return {
      total: rows.length,
      activeDiscount,
      anyDiscount,
      featured,
      isNew,
      untagged,
      dirty,
    };
  }, [rows, referenceTime]);

  const brands = useMemo(() => {
    return [...new Set(rows.map((r) => r.brand_name?.trim()).filter((b): b is string => Boolean(b)))].sort((a, b) =>
      a.localeCompare(b, "vi"),
    );
  }, [rows]);

  const hasActiveFilter =
    tagFilter !== "all" ||
    brandFilter !== "all" ||
    priceFilter !== "all" ||
    sortBy !== "promoted" ||
    keyword.trim() !== "";

  const visibleRows = useMemo(() => {
    const q = keyword.trim().toLocaleLowerCase("vi");

    const filtered = rows.filter((row) => {
      const dState = getDiscountState(row, referenceTime);
      const hasDiscount = dState === "active" || dState === "scheduled";

      if (tagFilter === "discount" && !hasDiscount) return false;
      if (tagFilter === "featured" && !row.is_featured) return false;
      if (tagFilter === "new" && !row.is_new) return false;
      if (tagFilter === "untagged" && (hasDiscount || row.is_featured || row.is_new)) return false;
      if (tagFilter === "dirty" && !row.dirty) return false;

      if (brandFilter !== "all" && (row.brand_name?.trim() || "") !== brandFilter) return false;

      const price = Number(row.price ?? 0);
      if (priceFilter === "under5" && price >= 5_000_000) return false;
      if (priceFilter === "5to10" && (price < 5_000_000 || price > 10_000_000)) return false;
      if (priceFilter === "10to20" && (price < 10_000_000 || price > 20_000_000)) return false;
      if (priceFilter === "over20" && price <= 20_000_000) return false;

      if (q) {
        const hay = `${row.name} ${row.brand_name ?? ""} ${row.id}`.toLocaleLowerCase("vi");
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "featured_order") {
        if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
        return Number(a.featured_sort_order) - Number(b.featured_sort_order);
      }
      if (sortBy === "discount_desc") {
        return Number(b.discount_percent || 0) - Number(a.discount_percent || 0);
      }
      if (sortBy === "price_asc") return Number(a.price) - Number(b.price);
      if (sortBy === "price_desc") return Number(b.price) - Number(a.price);
      if (sortBy === "name_asc") return a.name.localeCompare(b.name, "vi");

      // Default "promoted": active discount -> featured -> new -> newest id
      const score = (r: DraftRow) => {
        const ds = getDiscountState(r, referenceTime);
        return (ds === "active" ? 8 : ds === "scheduled" ? 4 : 0) + (r.is_featured ? 4 : 0) + (r.is_new ? 2 : 0);
      };
      const diff = score(b) - score(a);
      return diff !== 0 ? diff : b.id - a.id;
    });
  }, [rows, tagFilter, brandFilter, priceFilter, sortBy, keyword, referenceTime]);

  return (
    <AdminLayout title="Sản phẩm trang chủ">
      {/* HERO BANNER */}
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <button
                type="button"
                className="btn btn-sm p-0 border-0 bg-transparent"
                onClick={() => setTagFilter("discount")}
              >
                <Badge pill bg="danger" className="px-3 py-2">
                  <i className="bi bi-fire me-1" aria-hidden="true" />
                  {counts.activeDiscount} đang giảm giá
                </Badge>
              </button>
              <button
                type="button"
                className="btn btn-sm p-0 border-0 bg-transparent"
                onClick={() => setTagFilter("featured")}
              >
                <Badge pill bg="primary" className="px-3 py-2">
                  <i className="bi bi-star-fill me-1" aria-hidden="true" />
                  {counts.featured} nổi bật
                </Badge>
              </button>
              <button
                type="button"
                className="btn btn-sm p-0 border-0 bg-transparent"
                onClick={() => setTagFilter("new")}
              >
                <Badge pill bg="success" className="px-3 py-2">
                  <i className="bi bi-stars me-1" aria-hidden="true" />
                  {counts.isNew} sản phẩm mới
                </Badge>
              </button>
            </div>
            <h2 className="admin-hero-title mb-1">Điều chỉnh sản phẩm trang chủ</h2>
            <p className="text-secondary mb-0">
              Bật nhanh các sản phẩm <strong>Giảm giá</strong>, <strong>Nổi bật / Bán chạy</strong> và{" "}
              <strong>Sản phẩm mới</strong> để hiển thị trực tiếp ngoài trang chủ cửa hàng.
            </p>
          </Col>

          <Col xs={12} lg="auto">
            <div className="d-flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline-secondary"
                className="apple-btn-pill px-3"
                disabled={loading}
                onClick={refreshList}
              >
                <i className={`bi ${loading ? "bi-hourglass-split" : "bi-arrow-clockwise"} me-2`} aria-hidden="true" />
                Làm mới
              </Button>
              <Link to="/" target="_blank" rel="noreferrer" className="btn btn-primary apple-btn-pill px-4">
                <i className="bi bi-box-arrow-up-right me-2" aria-hidden="true" />
                Xem trang chủ
              </Link>
            </div>
          </Col>
        </Row>
      </section>

      {/* KPI STRIP */}
      <Row className="g-3 mb-4">
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Đang giảm giá"
            value={loading ? "…" : counts.activeDiscount}
            icon="bi-percent"
            tone="danger"
            note={counts.anyDiscount > counts.activeDiscount ? `${counts.anyDiscount - counts.activeDiscount} sắp diễn ra` : "Hiển thị mục Ưu đãi nóng"}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Sản phẩm nổi bật"
            value={loading ? "…" : counts.featured}
            icon="bi-star"
            tone="primary"
            note="Hiển thị mục Bán chạy"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Sản phẩm mới"
            value={loading ? "…" : counts.isNew}
            icon="bi-stars"
            tone="success"
            note="Hiển thị mục Điện thoại mới về"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng điện thoại"
            value={loading ? "…" : counts.total}
            icon="bi-phone"
            tone="info"
            note={`${counts.untagged} mẫu chưa gắn nhãn`}
          />
        </Col>
      </Row>

      {/* FILTER BAR */}
      <section className="admin-filter-bar mb-4" aria-label="Bộ lọc sản phẩm trang chủ">
        {/* Quick Tag Pills */}
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3 pb-3 border-bottom">
          <span className="small fw-semibold text-secondary me-1">
            <i className="bi bi-funnel me-1" aria-hidden="true" />
            Nhóm trang chủ:
          </span>
          {(
            [
              { id: "all", label: "Tất cả", count: counts.total },
              { id: "discount", label: "Giảm giá", count: counts.anyDiscount },
              { id: "featured", label: "Nổi bật", count: counts.featured },
              { id: "new", label: "Sản phẩm mới", count: counts.isNew },
              { id: "untagged", label: "Chưa gắn nhãn", count: counts.untagged },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`btn btn-sm apple-btn-pill px-3 ${tagFilter === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setTagFilter(tab.id)}
            >
              {tab.label} <span className="ms-1 opacity-75">{tab.count}</span>
            </button>
          ))}

          {counts.dirty > 0 && (
            <button
              type="button"
              className={`btn btn-sm apple-btn-pill px-3 ${tagFilter === "dirty" ? "btn-warning" : "btn-outline-warning"}`}
              onClick={() => setTagFilter("dirty")}
            >
              <i className="bi bi-pencil-fill me-1" aria-hidden="true" />
              Chưa lưu ({counts.dirty})
            </button>
          )}
        </div>

        {/* Precision Filters */}
        <Row className="g-3 align-items-end">
          <Col xs={12} lg={4}>
            <Form.Label htmlFor="hp-search" className="small fw-semibold text-secondary mb-1">
              Tìm kiếm
            </Form.Label>
            <InputGroup size="sm">
              <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                <i className="bi bi-search" aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                id="hp-search"
                type="search"
                placeholder="Tìm tên điện thoại, hãng, mã #ID..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="border-start-0"
              />
            </InputGroup>
          </Col>

          <Col xs={6} md={4} lg={2}>
            <Form.Label htmlFor="hp-brand" className="small fw-semibold text-secondary mb-1">
              Hãng
            </Form.Label>
            <Form.Select
              id="hp-brand"
              size="sm"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
            >
              <option value="all">Tất cả hãng</option>
              {brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col xs={6} md={4} lg={3}>
            <Form.Label htmlFor="hp-price" className="small fw-semibold text-secondary mb-1">
              Mức giá
            </Form.Label>
            <Form.Select
              id="hp-price"
              size="sm"
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as PriceFilter)}
            >
              <option value="all">Tất cả mức giá</option>
              <option value="under5">Dưới 5 triệu</option>
              <option value="5to10">5 – 10 triệu</option>
              <option value="10to20">10 – 20 triệu</option>
              <option value="over20">Trên 20 triệu</option>
            </Form.Select>
          </Col>

          <Col xs={12} md={4} lg={3}>
            <Form.Label htmlFor="hp-sort" className="small fw-semibold text-secondary mb-1">
              Sắp xếp
            </Form.Label>
            <Form.Select
              id="hp-sort"
              size="sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="promoted">Đang hiện trang chủ trước</option>
              <option value="featured_order">Thứ tự nổi bật</option>
              <option value="discount_desc">% Giảm giá cao nhất</option>
              <option value="price_asc">Giá thấp → cao</option>
              <option value="price_desc">Giá cao → thấp</option>
              <option value="name_asc">Tên A → Z</option>
            </Form.Select>
          </Col>
        </Row>

        {hasActiveFilter && (
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-3 border-top">
            <small className="text-secondary">
              Đang hiển thị <strong className="text-body">{visibleRows.length}</strong> / {rows.length} mẫu điện thoại
            </small>
            <Button
              type="button"
              size="sm"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              onClick={resetFilters}
            >
              <i className="bi bi-x-lg me-1" aria-hidden="true" />
              Đặt lại bộ lọc
            </Button>
          </div>
        )}
      </section>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="rounded-4 mb-4">
          <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
          {error}
        </Alert>
      )}

      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice("")} className="rounded-4 mb-4">
          <i className="bi bi-check-circle me-2" aria-hidden="true" />
          {notice}
        </Alert>
      )}

      {/* MANAGEMENT TABLE */}
      <Card className="admin-panel">
        <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <h3 className="h6 fw-bold mb-1">Cấu hình hiển thị ngoài trang chủ</h3>
            <small className="text-secondary">
              Thay đổi giảm giá sẽ tự động áp dụng cho trang chủ, thẻ sản phẩm, giỏ hàng và đơn hàng.
            </small>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            {counts.dirty > 0 && (
              <Button
                type="button"
                size="sm"
                variant="primary"
                className="apple-btn-pill px-3"
                disabled={savingAll}
                onClick={() => void saveAllDirty()}
              >
                {savingAll ? (
                  <>
                    <Spinner animation="border" size="sm" className="me-2" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <i className="bi bi-cloud-check me-2" aria-hidden="true" />
                    Lưu tất cả ({counts.dirty})
                  </>
                )}
              </Button>
            )}
            <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
              {visibleRows.length} sản phẩm
            </Badge>
          </div>
        </Card.Header>

        {loading ? (
          <Card.Body className="p-4">
            <Placeholder animation="glow">
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 56 }} />
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 56 }} />
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 56 }} />
            </Placeholder>
          </Card.Body>
        ) : visibleRows.length === 0 ? (
          <AdminEmptyState
            icon="bi-house-gear"
            title="Không tìm thấy sản phẩm phù hợp"
            description="Thử chọn nhóm trang chủ khác hoặc đặt lại bộ lọc để xem toàn bộ danh sách điện thoại."
          />
        ) : (
          <div className="table-responsive">
            <Table hover className="admin-table mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Điện thoại & Giá</th>
                  <th>Hiển thị trang chủ</th>
                  <th>Giảm giá (%)</th>
                  <th>Thời gian áp dụng</th>
                  <th className="pe-4 text-end">Lưu</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const pct = Number(row.discount_percent);
                  const hasValidPct = row.discount_percent.trim() !== "" && Number.isFinite(pct) && pct > 0 && pct < 100;
                  const finalPrice = hasValidPct ? Math.round(Number(row.price) * (1 - pct / 100)) : Number(row.price);
                  const dState = getDiscountState(row, referenceTime);

                  return (
                    <tr key={row.id} className="admin-order-row">
                      {/* PRODUCT + LIVE PRICE PREVIEW */}
                      <td className="ps-4" style={{ minWidth: 250 }}>
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="rounded-3 border bg-white d-flex align-items-center justify-content-center flex-shrink-0 p-1"
                            style={{ width: 54, height: 54 }}
                          >
                            {row.image_url ? (
                              <img
                                src={resolveImageUrl(row.image_url) ?? ""}
                                alt={row.name}
                                width={46}
                                height={46}
                                style={{ objectFit: "contain", maxWidth: "100%", maxHeight: "100%" }}
                              />
                            ) : (
                              <i className="bi bi-phone text-secondary fs-5" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="fw-semibold text-truncate" style={{ maxWidth: 230 }}>
                              {row.name}
                            </div>
                            <div className="small text-secondary mb-1">{row.brand_name || "—"}</div>
                            <div className="d-flex flex-wrap align-items-baseline gap-2">
                              <span className={`small admin-money ${hasValidPct ? "text-danger" : ""}`}>
                                {formatVnd(finalPrice)}
                              </span>
                              {hasValidPct && (
                                <span className="small text-secondary text-decoration-line-through">
                                  {formatVnd(Number(row.price))}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* NEW + FEATURED SWITCHES */}
                      <td style={{ minWidth: 185 }}>
                        <div className="d-grid gap-2">
                          <Form.Check
                            type="switch"
                            id={`hp-new-${row.id}`}
                            label={<span className="small fw-medium">Sản phẩm mới</span>}
                            checked={row.is_new}
                            onChange={(e) => patchRow(row.id, { is_new: e.target.checked })}
                          />
                          <Form.Check
                            type="switch"
                            id={`hp-feat-${row.id}`}
                            label={<span className="small fw-medium">Nổi bật / Bán chạy</span>}
                            checked={row.is_featured}
                            onChange={(e) => patchRow(row.id, { is_featured: e.target.checked })}
                          />
                          {row.is_featured && (
                            <InputGroup size="sm" style={{ maxWidth: 150 }}>
                              <InputGroup.Text className="small">Thứ tự</InputGroup.Text>
                              <Form.Control
                                type="number"
                                min={0}
                                max={9999}
                                aria-label="Thứ tự nổi bật"
                                value={row.featured_sort_order}
                                onChange={(e) => patchRow(row.id, { featured_sort_order: Number(e.target.value) })}
                              />
                            </InputGroup>
                          )}
                        </div>
                      </td>

                      {/* DISCOUNT PERCENT + QUICK PRESETS */}
                      <td style={{ minWidth: 180 }}>
                        <InputGroup size="sm" className="mb-2" style={{ maxWidth: 150 }}>
                          <Form.Control
                            type="number"
                            min={1}
                            max={99}
                            step="1"
                            placeholder="0"
                            aria-label="Phần trăm giảm giá"
                            value={row.discount_percent}
                            onChange={(e) => patchRow(row.id, { discount_percent: e.target.value })}
                          />
                          <InputGroup.Text>%</InputGroup.Text>
                        </InputGroup>

                        <div className="d-flex flex-wrap gap-1 mb-1">
                          {[10, 15, 20].map((preset) => (
                            <Button
                              key={preset}
                              type="button"
                              size="sm"
                              variant={Number(row.discount_percent) === preset ? "danger" : "outline-secondary"}
                              className="py-0 px-2 rounded-pill"
                              style={{ fontSize: "0.72rem" }}
                              onClick={() => applyQuickDiscount(row, preset)}
                            >
                              -{preset}%
                            </Button>
                          ))}
                          {row.discount_percent.trim() !== "" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline-danger"
                              className="py-0 px-2 rounded-pill"
                              style={{ fontSize: "0.72rem" }}
                              onClick={() => clearDiscount(row)}
                            >
                              Tắt
                            </Button>
                          )}
                        </div>

                        <div>
                          {dState === "active" && (
                            <Badge bg="danger-subtle" text="danger" pill className="px-2 py-1">
                              Đang giảm -{Math.round(pct)}%
                            </Badge>
                          )}
                          {dState === "scheduled" && (
                            <Badge bg="info-subtle" text="info" pill className="px-2 py-1">
                              Sắp diễn ra
                            </Badge>
                          )}
                          {dState === "expired" && (
                            <Badge bg="secondary-subtle" text="secondary" pill className="px-2 py-1">
                              Đã hết hạn
                            </Badge>
                          )}
                          {dState === "incomplete" && (
                            <Badge bg="warning-subtle" text="warning" pill className="px-2 py-1">
                              Chọn ngày áp dụng
                            </Badge>
                          )}
                        </div>
                      </td>

                      {/* DISCOUNT SCHEDULE + QUICK DURATION */}
                      <td style={{ minWidth: 230 }}>
                        <div className="d-grid gap-2 mb-2">
                          <Form.Control
                            size="sm"
                            type="datetime-local"
                            aria-label="Bắt đầu giảm giá"
                            value={row.startsInput}
                            onChange={(e) => patchRow(row.id, { startsInput: e.target.value })}
                          />
                          <Form.Control
                            size="sm"
                            type="datetime-local"
                            aria-label="Kết thúc giảm giá"
                            value={row.endsInput}
                            onChange={(e) => patchRow(row.id, { endsInput: e.target.value })}
                          />
                        </div>
                        <div className="d-flex flex-wrap gap-1">
                          {[7, 14, 30].map((days) => (
                            <Button
                              key={days}
                              type="button"
                              size="sm"
                              variant="outline-secondary"
                              className="py-0 px-2 rounded-pill"
                              style={{ fontSize: "0.72rem" }}
                              onClick={() => applyQuickDuration(row, days)}
                            >
                              +{days} ngày
                            </Button>
                          ))}
                        </div>
                      </td>

                      {/* SAVE ACTION */}
                      <td className="pe-4 text-end text-nowrap">
                        <Button
                          type="button"
                          size="sm"
                          variant={row.dirty ? "primary" : "outline-secondary"}
                          className="apple-btn-pill px-3"
                          disabled={row.saving || savingAll}
                          onClick={() => void saveRow(row)}
                        >
                          {row.saving ? (
                            <Spinner animation="border" size="sm" />
                          ) : (
                            <>
                              <i className={`bi ${row.dirty ? "bi-check-lg" : "bi-save"} me-1`} aria-hidden="true" />
                              Lưu
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </AdminLayout>
  );
}
