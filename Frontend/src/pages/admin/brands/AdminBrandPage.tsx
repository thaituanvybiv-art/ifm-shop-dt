import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Alert, Badge, Button, Card, Col, Form, InputGroup, Modal, Placeholder, Row, Spinner, Table } from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { AdminEmptyState, AdminStat, StatusBadge } from "../../../components/admin/AdminUI";
import { createAdminBrand, deleteAdminBrand, getAdminBrands, updateAdminBrand } from "../../../services/adminService";
import { useTheme } from "../../../contexts/ThemeContext";

interface BrandRow {
  id: number;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string | null;
  status: "active" | "inactive";
  product_count: number;
  categories: string | null;
}

type BrandFilter = "all" | "with_products" | "active" | "inactive" | "empty";
type BrandSort = "products_desc" | "name_asc" | "newest";

interface BrandDraft {
  name: string;
  slug: string;
  logo_url: string;
  description: string;
}

const EMPTY_DRAFT: BrandDraft = {
  name: "",
  slug: "",
  logo_url: "",
  description: "",
};

function resolveBrandLogo(logoUrl: string | null | undefined, slug: string, isDark: boolean): string {
  const cleaned = (logoUrl ?? "").trim();
  if (cleaned) {
    if (isDark && cleaned.startsWith("/brands/") && !cleaned.startsWith("/brands/dark/")) {
      return cleaned.replace("/brands/", "/brands/dark/");
    }
    return cleaned;
  }
  if (!slug) return "";
  return isDark ? `/brands/dark/${slug}.svg` : `/brands/${slug}.svg`;
}

export default function AdminBrandPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [rows, setRows] = useState<BrandRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Filters
  const [filterMode, setFilterMode] = useState<BrandFilter>("all");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<BrandSort>("products_desc");

  // Modals & action states
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<BrandDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BrandRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAdminBrands()
      .then((data) => {
        if (!cancelled) {
          setRows(data as BrandRow[]);
          setError("");
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Không tải được danh sách thương hiệu.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  function refreshBrands() {
    setLoading(true);
    setError("");
    setReloadTick((t) => t + 1);
  }

  function resetFilters() {
    setFilterMode("all");
    setQuery("");
    setSortBy("products_desc");
  }

  function openCreateModal() {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setFormOpen(true);
  }

  function openEditModal(brand: BrandRow) {
    setEditingId(brand.id);
    setDraft({
      name: brand.name,
      slug: brand.slug,
      logo_url: brand.logo_url ?? "",
      description: brand.description ?? "",
    });
    setFormOpen(true);
  }

  async function handleSaveBrand(event: FormEvent) {
    event.preventDefault();
    if (!draft.name.trim()) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        name: draft.name.trim(),
        slug: draft.slug.trim() || undefined,
        logo_url: draft.logo_url.trim() || null,
        description: draft.description.trim() || null,
      };
      if (editingId) {
        await updateAdminBrand(editingId, payload);
        setNotice(`Đã cập nhật thương hiệu “${payload.name}”.`);
      } else {
        await createAdminBrand(payload);
        setNotice(`Đã thêm thương hiệu mới “${payload.name}”.`);
      }
      setFormOpen(false);
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
      refreshBrands();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không lưu được thương hiệu.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(row: BrandRow) {
    const nextStatus = row.status === "active" ? "inactive" : "active";
    setBusyId(row.id);
    setError("");
    setNotice("");
    try {
      await updateAdminBrand(row.id, { status: nextStatus });
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, status: nextStatus } : item)));
      setNotice(
        nextStatus === "active"
          ? `Đã bật hiển thị thương hiệu “${row.name}”.`
          : `Đã ẩn thương hiệu “${row.name}”.`,
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không cập nhật được trạng thái thương hiệu.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRemoveBrand() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await deleteAdminBrand(deleteTarget.id);
      setNotice(`Đã ngừng hiển thị thương hiệu “${deleteTarget.name}”.`);
      setDeleteTarget(null);
      refreshBrands();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Không thể ngừng hiển thị thương hiệu.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const stats = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((b) => b.status === "active").length;
    const inactive = total - active;
    const withProducts = rows.filter((b) => Number(b.product_count) > 0).length;
    const empty = total - withProducts;
    const totalProducts = rows.reduce((sum, b) => sum + Number(b.product_count ?? 0), 0);
    return { total, active, inactive, withProducts, empty, totalProducts };
  }, [rows]);

  const hasActiveFilter = filterMode !== "all" || query.trim() !== "" || sortBy !== "products_desc";

  const visibleRows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("vi");
    const filtered = rows.filter((b) => {
      if (filterMode === "with_products" && Number(b.product_count) <= 0) return false;
      if (filterMode === "active" && b.status !== "active") return false;
      if (filterMode === "inactive" && b.status !== "inactive") return false;
      if (filterMode === "empty" && Number(b.product_count) > 0) return false;
      if (q) {
        const hay = `${b.name} ${b.slug} ${b.description ?? ""}`.toLocaleLowerCase("vi");
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "name_asc") return a.name.localeCompare(b.name, "vi");
      if (sortBy === "newest") return b.id - a.id;
      const diff = Number(b.product_count) - Number(a.product_count);
      return diff !== 0 ? diff : a.name.localeCompare(b.name, "vi");
    });
  }, [rows, filterMode, query, sortBy]);

  const previewLogoUrl = resolveBrandLogo(draft.logo_url, draft.slug.trim(), isDark);

  return (
    <AdminLayout title="Quản lý thương hiệu">
      {/* HERO BANNER */}
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <button
                type="button"
                className="btn btn-sm p-0 border-0 bg-transparent"
                onClick={() => setFilterMode("with_products")}
              >
                <Badge pill bg="primary" className="px-3 py-2">
                  <i className="bi bi-phone me-1" aria-hidden="true" />
                  {stats.withProducts} hãng có điện thoại
                </Badge>
              </button>
              <button
                type="button"
                className="btn btn-sm p-0 border-0 bg-transparent"
                onClick={() => setFilterMode("active")}
              >
                <Badge pill bg="success" className="px-3 py-2">
                  <i className="bi bi-check-circle me-1" aria-hidden="true" />
                  {stats.active} đang hoạt động
                </Badge>
              </button>
              {stats.inactive > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 bg-transparent"
                  onClick={() => setFilterMode("inactive")}
                >
                  <Badge pill bg="secondary" className="px-3 py-2">
                    {stats.inactive} đang ẩn
                  </Badge>
                </button>
              )}
            </div>
            <h2 className="admin-hero-title mb-1">Thương hiệu điện thoại</h2>
            <p className="text-secondary mb-0">
              Quản lý logo, thông tin hiển thị và trạng thái hoạt động của các hãng điện thoại trên IFM Shop.
            </p>
          </Col>

          <Col xs={12} lg="auto">
            <div className="d-flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline-secondary"
                className="apple-btn-pill px-3"
                disabled={loading}
                onClick={refreshBrands}
              >
                <i className={`bi ${loading ? "bi-hourglass-split" : "bi-arrow-clockwise"} me-2`} aria-hidden="true" />
                Làm mới
              </Button>
              <Button
                type="button"
                variant="primary"
                className="apple-btn-pill px-4"
                onClick={openCreateModal}
              >
                <i className="bi bi-plus-lg me-2" aria-hidden="true" />
                Thêm thương hiệu
              </Button>
            </div>
          </Col>
        </Row>
      </section>

      {/* KPI STRIP */}
      <Row className="g-3 mb-4">
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng thương hiệu"
            value={loading ? "…" : stats.total}
            icon="bi-award"
            tone="primary"
            note="Lưu trong hệ thống"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Đang hoạt động"
            value={loading ? "…" : stats.active}
            icon="bi-check-circle"
            tone="success"
            note={`${stats.inactive} thương hiệu đang ẩn`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Hãng có điện thoại"
            value={loading ? "…" : stats.withProducts}
            icon="bi-phone"
            tone="info"
            note={`${stats.empty} hãng chưa gắn sản phẩm`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Sản phẩm đã gắn hãng"
            value={loading ? "…" : stats.totalProducts}
            icon="bi-box-seam"
            tone="warning"
            note="Tổng mẫu máy đang quản lý"
          />
        </Col>
      </Row>

      {/* FILTER BAR */}
      <section className="admin-filter-bar mb-4" aria-label="Bộ lọc thương hiệu">
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3 pb-3 border-bottom">
          <span className="small fw-semibold text-secondary me-1">
            <i className="bi bi-funnel me-1" aria-hidden="true" />
            Lọc nhanh:
          </span>
          {(
            [
              { id: "all", label: "Tất cả", count: stats.total },
              { id: "with_products", label: "Có điện thoại", count: stats.withProducts },
              { id: "active", label: "Đang hoạt động", count: stats.active },
              { id: "inactive", label: "Đang ẩn", count: stats.inactive },
              { id: "empty", label: "Chưa có sản phẩm", count: stats.empty },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`btn btn-sm apple-btn-pill px-3 ${filterMode === tab.id ? "btn-primary" : "btn-outline-secondary"}`}
              onClick={() => setFilterMode(tab.id)}
            >
              {tab.label} <span className="ms-1 opacity-75">{tab.count}</span>
            </button>
          ))}
        </div>

        <Row className="g-3 align-items-end">
          <Col xs={12} md={7} lg={6}>
            <Form.Label htmlFor="brand-search" className="small fw-semibold text-secondary mb-1">
              Tìm kiếm thương hiệu
            </Form.Label>
            <InputGroup size="sm">
              <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                <i className="bi bi-search" aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                id="brand-search"
                type="search"
                placeholder="Tìm theo tên hãng, slug hoặc mô tả..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="border-start-0"
              />
            </InputGroup>
          </Col>

          <Col xs={12} md={5} lg={3}>
            <Form.Label htmlFor="brand-sort" className="small fw-semibold text-secondary mb-1">
              Sắp xếp
            </Form.Label>
            <Form.Select
              id="brand-sort"
              size="sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as BrandSort)}
            >
              <option value="products_desc">Nhiều sản phẩm nhất</option>
              <option value="name_asc">Tên A → Z</option>
              <option value="newest">Mới nhất</option>
            </Form.Select>
          </Col>

          {hasActiveFilter && (
            <Col xs={12} lg={3} className="text-lg-end">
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

      {/* BRAND TABLE */}
      <Card className="admin-panel">
        <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h3 className="h6 fw-bold mb-1">Danh sách thương hiệu</h3>
            <small className="text-secondary">
              {loading ? "Đang tải dữ liệu..." : `Hiển thị ${visibleRows.length} / ${rows.length} thương hiệu`}
            </small>
          </div>
          <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
            {visibleRows.length} kết quả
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
        ) : visibleRows.length === 0 ? (
          <AdminEmptyState
            icon="bi-award"
            title="Không tìm thấy thương hiệu phù hợp"
            description="Thử thay đổi bộ lọc hoặc thêm thương hiệu mới."
          />
        ) : (
          <div className="table-responsive">
            <Table hover className="admin-table mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Thương hiệu</th>
                  <th>Mô tả</th>
                  <th className="text-end">Số điện thoại</th>
                  <th className="text-center">Trạng thái</th>
                  <th className="pe-4 text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((brand) => {
                  const logoSrc = resolveBrandLogo(brand.logo_url, brand.slug, isDark);
                  const isBusy = busyId === brand.id;
                  return (
                    <tr key={brand.id} className="admin-order-row">
                      <td className="ps-4">
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="rounded-3 border d-flex align-items-center justify-content-center flex-shrink-0 px-2"
                            style={{
                              width: 84,
                              height: 44,
                              background: "var(--admin-elevated)",
                              borderColor: "var(--admin-border)",
                            }}
                          >
                            {logoSrc ? (
                              <img
                                src={logoSrc}
                                alt={brand.name}
                                style={{ maxWidth: "100%", maxHeight: 28, objectFit: "contain" }}
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <span className="fw-bold small text-secondary">{brand.name.slice(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="fw-semibold">{brand.name}</div>
                            <small className="text-secondary">/{brand.slug}</small>
                          </div>
                        </div>
                      </td>

                      <td className="text-secondary small" style={{ maxWidth: 280 }}>
                        <span className="d-block text-truncate">
                          {brand.description || "Chưa có mô tả"}
                        </span>
                      </td>

                      <td className="text-end">
                        <Badge
                          bg={brand.product_count > 0 ? "primary-subtle" : "secondary-subtle"}
                          text={brand.product_count > 0 ? "primary" : "secondary"}
                          pill
                          className="px-3 py-2"
                        >
                          {brand.product_count} mẫu
                        </Badge>
                      </td>

                      <td className="text-center">
                        <StatusBadge status={brand.status} />
                      </td>

                      <td className="pe-4 text-end text-nowrap">
                        <div className="d-inline-flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline-primary"
                            className="apple-btn-pill px-3"
                            onClick={() => openEditModal(brand)}
                          >
                            <i className="bi bi-pencil-square me-1" aria-hidden="true" />
                            Sửa
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline-secondary"
                            className="apple-btn-pill px-3"
                            disabled={isBusy}
                            onClick={() => void handleToggleStatus(brand)}
                          >
                            {isBusy ? (
                              <Spinner animation="border" size="sm" />
                            ) : brand.status === "active" ? (
                              "Ẩn"
                            ) : (
                              "Hiện"
                            )}
                          </Button>
                          {brand.status === "active" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline-danger"
                              className="apple-btn-pill px-3"
                              onClick={() => setDeleteTarget(brand)}
                            >
                              Ngừng
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {/* ADD / EDIT BRAND MODAL */}
      <Modal
        show={formOpen}
        onHide={() => {
          if (!saving) setFormOpen(false);
        }}
        centered
      >
        <Form onSubmit={handleSaveBrand}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title className="h6 fw-bold">
              <i className={`bi ${editingId ? "bi-pencil-square" : "bi-plus-circle"} text-primary me-2`} aria-hidden="true" />
              {editingId ? "Chỉnh sửa thương hiệu" : "Thêm thương hiệu mới"}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <div className="d-grid gap-3">
              <div>
                <Form.Label htmlFor="brand-name-input" className="small fw-semibold">
                  Tên thương hiệu <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  id="brand-name-input"
                  required
                  maxLength={120}
                  placeholder="Ví dụ: Apple, Samsung, Xiaomi..."
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </div>

              <div>
                <Form.Label htmlFor="brand-slug-input" className="small fw-semibold">
                  Slug (có thể để trống để tự tạo)
                </Form.Label>
                <Form.Control
                  id="brand-slug-input"
                  maxLength={140}
                  placeholder="ví dụ: apple, samsung..."
                  value={draft.slug}
                  onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                />
              </div>

              <div>
                <Form.Label htmlFor="brand-logo-input" className="small fw-semibold">
                  Logo URL
                </Form.Label>
                <Form.Control
                  id="brand-logo-input"
                  maxLength={500}
                  placeholder="/brands/apple.svg hoặc URL ảnh..."
                  value={draft.logo_url}
                  onChange={(e) => setDraft({ ...draft, logo_url: e.target.value })}
                />
                {previewLogoUrl && (
                  <div
                    className="mt-2 p-2 rounded-3 border d-inline-flex align-items-center justify-content-center"
                    style={{ minWidth: 110, height: 48, background: "var(--admin-elevated)" }}
                  >
                    <img
                      src={previewLogoUrl}
                      alt="Xem trước logo"
                      style={{ maxHeight: 30, maxWidth: 120, objectFit: "contain" }}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  </div>
                )}
              </div>

              <div>
                <Form.Label htmlFor="brand-desc-input" className="small fw-semibold">
                  Mô tả ngắn
                </Form.Label>
                <Form.Control
                  id="brand-desc-input"
                  as="textarea"
                  rows={2}
                  maxLength={500}
                  placeholder="Thông tin giới thiệu ngắn về thương hiệu..."
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="outline-secondary"
              className="apple-btn-pill px-3"
              disabled={saving}
              onClick={() => setFormOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="apple-btn-pill px-4"
              disabled={saving}
            >
              {saving ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Đang lưu...
                </>
              ) : editingId ? (
                "Cập nhật"
              ) : (
                "Thêm thương hiệu"
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* HIDE / STOP BRAND CONFIRMATION MODAL */}
      <Modal
        show={Boolean(deleteTarget)}
        onHide={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        centered
      >
        <Modal.Header closeButton={!deleting}>
          <Modal.Title className="h6 fw-bold">
            <i className="bi bi-exclamation-triangle text-danger me-2" aria-hidden="true" />
            Ngừng hiển thị thương hiệu
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-2">
            Bạn có chắc chắn muốn ngừng hiển thị thương hiệu <strong>{deleteTarget?.name}</strong>?
          </p>
          <small className="text-secondary d-block">
            Thương hiệu sẽ được chuyển sang trạng thái ẩn (bạn có thể bấm “Hiện” bất cứ lúc nào).
          </small>
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            className="apple-btn-pill px-3"
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="danger"
            className="apple-btn-pill px-4"
            disabled={deleting}
            onClick={() => void confirmRemoveBrand()}
          >
            {deleting ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Đang xử lý...
              </>
            ) : (
              "Xác nhận ngừng"
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
}
