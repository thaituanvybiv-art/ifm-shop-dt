import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, Button, Card, Col, Form, InputGroup, Modal, Placeholder, Row, Spinner, Table } from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { AdminEmptyState, AdminStat, StatusBadge } from "../../../components/admin/AdminUI";
import { deleteAdminProduct, getAdminProducts } from "../../../services/adminService";
import { resolveImageUrl } from "../../../utils/imageUrl";
import type { Product } from "../../../types/product";
import { useAuth } from "../../../hooks/useAuth";

type PriceRange = "all" | "under5" | "5to10" | "10to20" | "over20";
type StockFilter = "all" | "in_stock" | "low_stock" | "out_of_stock";
type StatusFilter = "all" | "active" | "inactive";
type SortOption = "newest" | "price_asc" | "price_desc" | "stock_asc" | "name_asc";

function formatVnd(value: number | string | undefined): string {
  const num = Number(value ?? 0);
  return `${(Number.isFinite(num) ? num : 0).toLocaleString("vi-VN")} ₫`;
}

export default function AdminProductListPage() {
  const { user } = useAuth();
  const canManageProducts = user?.roles.includes("ADMIN") ?? false;

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ variant: "success" | "warning"; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Filter states
  const [keyword, setKeyword] = useState("");
  const [brandFilter, setBrandFilter] = useState("all");
  const [priceRange, setPriceRange] = useState<PriceRange>("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  useEffect(() => {
    let cancelled = false;
    getAdminProducts()
      .then((list) => {
        if (!cancelled) {
          setProducts(list);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setProducts([]);
          setError(err instanceof Error ? err.message : "Backend chưa kết nối.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  function refreshProducts() {
    setLoading(true);
    setError("");
    setReloadTick((t) => t + 1);
  }

  async function confirmDeleteProduct() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      const result = await deleteAdminProduct(deleteTarget.id);
      if (result.deleted === false) {
        setProducts((prev) =>
          prev.map((item) => (item.id === deleteTarget.id ? { ...item, status: "inactive" } : item)),
        );
        setNotice({
          variant: "warning",
          text: result.message || `Đã chuyển "${deleteTarget.name}" sang trạng thái Ngừng bán.`,
        });
      } else {
        setProducts((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        setNotice({
          variant: "success",
          text: `Đã xóa sản phẩm "${deleteTarget.name}" (#${deleteTarget.id}).`,
        });
      }
      setDeleteTarget(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể xóa sản phẩm.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setKeyword("");
    setBrandFilter("all");
    setPriceRange("all");
    setStockFilter("all");
    setStatusFilter("all");
    setSortBy("newest");
  }

  const hasActiveFilter =
    keyword.trim() !== "" ||
    brandFilter !== "all" ||
    priceRange !== "all" ||
    stockFilter !== "all" ||
    statusFilter !== "all" ||
    sortBy !== "newest";

  // Brand chips with counts
  const brandStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const name = p.brand_name?.trim() || "Khác";
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [products]);

  // Summary metrics
  const stats = useMemo(() => {
    const total = products.length;
    const active = products.filter((p) => p.status !== "inactive").length;
    const lowStock = products.filter((p) => Number(p.stock_quantity ?? 0) > 0 && Number(p.stock_quantity ?? 0) <= 5).length;
    const outOfStock = products.filter((p) => Number(p.stock_quantity ?? 0) <= 0).length;
    return { total, active, lowStock, outOfStock };
  }, [products]);

  // Filtered + Sorted list
  const filteredProducts = useMemo(() => {
    const q = keyword.trim().toLowerCase();

    const matched = products.filter((p) => {
      const price = Number(p.price ?? 0);
      const stock = Number(p.stock_quantity ?? 0);
      const brandName = p.brand_name?.trim() || "Khác";

      if (brandFilter !== "all" && brandName.toLowerCase() !== brandFilter.toLowerCase()) return false;

      if (priceRange === "under5" && price >= 5_000_000) return false;
      if (priceRange === "5to10" && (price < 5_000_000 || price > 10_000_000)) return false;
      if (priceRange === "10to20" && (price < 10_000_000 || price > 20_000_000)) return false;
      if (priceRange === "over20" && price <= 20_000_000) return false;

      if (stockFilter === "in_stock" && stock <= 5) return false;
      if (stockFilter === "low_stock" && (stock <= 0 || stock > 5)) return false;
      if (stockFilter === "out_of_stock" && stock > 0) return false;

      if (statusFilter === "active" && p.status === "inactive") return false;
      if (statusFilter === "inactive" && p.status !== "inactive") return false;

      if (q) {
        const hay = `${p.name} ${p.id} ${p.brand_name ?? ""} ${p.slug ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === "price_asc") return Number(a.price ?? 0) - Number(b.price ?? 0);
      if (sortBy === "price_desc") return Number(b.price ?? 0) - Number(a.price ?? 0);
      if (sortBy === "stock_asc") return Number(a.stock_quantity ?? 0) - Number(b.stock_quantity ?? 0);
      if (sortBy === "name_asc") return a.name.localeCompare(b.name, "vi");
      return Number(b.id) - Number(a.id);
    });
  }, [products, keyword, brandFilter, priceRange, stockFilter, statusFilter, sortBy]);

  return (
    <AdminLayout title="Quản lý điện thoại">
      {/* HERO HEADER */}
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Badge pill bg="primary" className="px-3 py-2">
                <i className="bi bi-phone me-1" aria-hidden="true" />
                {loading ? "Đang tải..." : `${stats.total} mẫu điện thoại`}
              </Badge>
              {!loading && stats.lowStock > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 bg-transparent"
                  onClick={() => setStockFilter("low_stock")}
                >
                  <Badge pill bg="warning" text="dark" className="px-3 py-2">
                    <i className="bi bi-exclamation-triangle me-1" aria-hidden="true" />
                    {stats.lowStock} mẫu sắp hết hàng
                  </Badge>
                </button>
              )}
              {!loading && stats.outOfStock > 0 && (
                <button
                  type="button"
                  className="btn btn-sm p-0 border-0 bg-transparent"
                  onClick={() => setStockFilter("out_of_stock")}
                >
                  <Badge pill bg="danger" className="px-3 py-2">
                    <i className="bi bi-x-circle me-1" aria-hidden="true" />
                    {stats.outOfStock} mẫu hết hàng
                  </Badge>
                </button>
              )}
            </div>
            <h2 className="admin-hero-title mb-1">Danh sách điện thoại</h2>
            <p className="text-secondary mb-0">
              Quản lý toàn bộ sản phẩm điện thoại, giá bán, tồn kho và trạng thái hiển thị trên cửa hàng.
            </p>
          </Col>

          <Col xs={12} lg="auto">
            <div className="d-flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline-secondary"
                className="apple-btn-pill px-3"
                disabled={loading}
                onClick={refreshProducts}
              >
                <i className={`bi ${loading ? "bi-hourglass-split" : "bi-arrow-clockwise"} me-2`} aria-hidden="true" />
                Làm mới
              </Button>
              {canManageProducts && (
                <Link to="/admin/products/new" className="btn btn-primary apple-btn-pill px-4">
                  <i className="bi bi-plus-lg me-2" aria-hidden="true" />
                  Thêm điện thoại
                </Link>
              )}
            </div>
          </Col>
        </Row>
      </section>

      {/* KPI STRIP */}
      <Row className="g-3 mb-4">
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Tổng mẫu máy"
            value={loading ? "…" : stats.total}
            icon="bi-phone"
            tone="primary"
            note={`${brandStats.length} hãng điện thoại`}
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Đang hiển thị"
            value={loading ? "…" : stats.active}
            icon="bi-check-circle"
            tone="success"
            note="Mở bán trên cửa hàng"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Sắp hết hàng"
            value={loading ? "…" : stats.lowStock}
            icon="bi-exclamation-triangle"
            tone="warning"
            note="Tồn kho từ 1 – 5 máy"
          />
        </Col>
        <Col xs={12} sm={6} xl={3}>
          <AdminStat
            label="Hết hàng"
            value={loading ? "…" : stats.outOfStock}
            icon="bi-box-seam"
            tone="danger"
            note="Cần nhập thêm tồn kho"
          />
        </Col>
      </Row>

      {/* FILTER BAR */}
      <section className="admin-filter-bar mb-4" aria-label="Bộ lọc sản phẩm">
        {/* Quick Brand Pills */}
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3 pb-3 border-bottom">
          <span className="small fw-semibold text-secondary me-1">
            <i className="bi bi-funnel me-1" aria-hidden="true" />
            Hãng:
          </span>
          <button
            type="button"
            className={`btn btn-sm apple-btn-pill px-3 ${brandFilter === "all" ? "btn-primary" : "btn-outline-secondary"}`}
            onClick={() => setBrandFilter("all")}
          >
            Tất cả <span className="ms-1 opacity-75">{products.length}</span>
          </button>
          {brandStats.map((brand) => {
            const active = brandFilter.toLowerCase() === brand.name.toLowerCase();
            return (
              <button
                key={brand.name}
                type="button"
                className={`btn btn-sm apple-btn-pill px-3 ${active ? "btn-primary" : "btn-outline-secondary"}`}
                onClick={() => setBrandFilter(brand.name)}
              >
                {brand.name} <span className="ms-1 opacity-75">{brand.count}</span>
              </button>
            );
          })}
        </div>

        {/* Precision Filters */}
        <Row className="g-3 align-items-end">
          <Col xs={12} lg={4}>
            <Form.Label htmlFor="prod-search" className="small fw-semibold text-secondary mb-1">
              Tìm kiếm
            </Form.Label>
            <InputGroup size="sm">
              <InputGroup.Text className="bg-transparent border-end-0 text-secondary">
                <i className="bi bi-search" aria-hidden="true" />
              </InputGroup.Text>
              <Form.Control
                id="prod-search"
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm theo tên điện thoại, mã #ID, hãng..."
                className="border-start-0"
              />
            </InputGroup>
          </Col>

          <Col xs={6} md={3} lg={2}>
            <Form.Label htmlFor="prod-price" className="small fw-semibold text-secondary mb-1">
              Mức giá
            </Form.Label>
            <Form.Select
              id="prod-price"
              size="sm"
              value={priceRange}
              onChange={(e) => setPriceRange(e.target.value as PriceRange)}
            >
              <option value="all">Tất cả mức giá</option>
              <option value="under5">Dưới 5 triệu</option>
              <option value="5to10">5 – 10 triệu</option>
              <option value="10to20">10 – 20 triệu</option>
              <option value="over20">Trên 20 triệu</option>
            </Form.Select>
          </Col>

          <Col xs={6} md={3} lg={2}>
            <Form.Label htmlFor="prod-stock" className="small fw-semibold text-secondary mb-1">
              Tồn kho
            </Form.Label>
            <Form.Select
              id="prod-stock"
              size="sm"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as StockFilter)}
            >
              <option value="all">Tất cả tồn kho</option>
              <option value="in_stock">Ổn định (&gt; 5)</option>
              <option value="low_stock">Sắp hết (1 – 5)</option>
              <option value="out_of_stock">Hết hàng (0)</option>
            </Form.Select>
          </Col>

          <Col xs={6} md={3} lg={2}>
            <Form.Label htmlFor="prod-status" className="small fw-semibold text-secondary mb-1">
              Hiển thị
            </Form.Label>
            <Form.Select
              id="prod-status"
              size="sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hiển thị</option>
              <option value="inactive">Ngừng bán</option>
            </Form.Select>
          </Col>

          <Col xs={6} md={3} lg={2}>
            <Form.Label htmlFor="prod-sort" className="small fw-semibold text-secondary mb-1">
              Sắp xếp
            </Form.Label>
            <Form.Select
              id="prod-sort"
              size="sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="newest">Mới nhất</option>
              <option value="price_asc">Giá thấp → cao</option>
              <option value="price_desc">Giá cao → thấp</option>
              <option value="stock_asc">Tồn kho thấp → cao</option>
              <option value="name_asc">Tên A → Z</option>
            </Form.Select>
          </Col>
        </Row>

        {hasActiveFilter && (
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-3 border-top">
            <small className="text-secondary">
              Đang hiển thị <strong className="text-body">{filteredProducts.length}</strong> / {products.length} mẫu điện thoại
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

      {notice && (
        <Alert
          variant={notice.variant}
          dismissible
          onClose={() => setNotice(null)}
          className="rounded-4 mb-4"
        >
          <i className={`bi ${notice.variant === "success" ? "bi-check-circle" : "bi-info-circle"} me-2`} aria-hidden="true" />
          {notice.text}
        </Alert>
      )}

      {error && (
        <Alert variant="danger" className="rounded-4 d-flex align-items-center justify-content-between gap-3 mb-4">
          <span>
            <i className="bi bi-exclamation-triangle me-2" aria-hidden="true" />
            {error}
          </span>
          <Button size="sm" variant="outline-danger" className="apple-btn-pill" onClick={refreshProducts}>
            Thử lại
          </Button>
        </Alert>
      )}

      {/* PRODUCT TABLE */}
      <Card className="admin-panel">
        <Card.Header className="p-4 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <h3 className="h6 fw-bold mb-1">Bảng danh sách điện thoại</h3>
            <small className="text-secondary">
              {loading ? "Đang đồng bộ dữ liệu..." : `${filteredProducts.length} sản phẩm phù hợp`}
            </small>
          </div>
          <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
            {filteredProducts.length} kết quả
          </Badge>
        </Card.Header>

        {loading ? (
          <Card.Body className="p-4">
            <Placeholder animation="glow">
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 48 }} />
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 48 }} />
              <Placeholder xs={12} className="mb-3 rounded" style={{ height: 48 }} />
              <Placeholder xs={10} className="rounded" style={{ height: 48 }} />
            </Placeholder>
          </Card.Body>
        ) : filteredProducts.length === 0 ? (
          <AdminEmptyState
            icon="bi-phone"
            title="Không tìm thấy điện thoại phù hợp"
            description="Thử thay đổi từ khóa, hãng hoặc khoảng giá để xem thêm sản phẩm."
          />
        ) : (
          <div className="table-responsive">
            <Table hover className="admin-table mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4">Điện thoại</th>
                  <th>Hãng</th>
                  <th className="text-end">Giá bán</th>
                  <th className="text-end">Tồn kho</th>
                  <th className="text-center">Trạng thái</th>
                  <th className="pe-4 text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => {
                  const stock = Number(p.stock_quantity ?? 0);
                  const stockTone = stock <= 0 ? "danger" : stock <= 5 ? "warning" : "success";
                  const stockLabel = stock <= 0 ? "Hết hàng" : `${stock} máy`;
                  return (
                    <tr key={p.id} className="admin-order-row">
                      <td className="ps-4">
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="rounded-3 border bg-white d-flex align-items-center justify-content-center flex-shrink-0 p-1"
                            style={{ width: 54, height: 54 }}
                          >
                            {resolveImageUrl(p.image_url) ? (
                              <img
                                src={resolveImageUrl(p.image_url) ?? ""}
                                alt={p.name}
                                width={46}
                                height={46}
                                style={{ objectFit: "contain", maxWidth: "100%", maxHeight: "100%" }}
                                onError={(e) => {
                                  e.currentTarget.style.visibility = "hidden";
                                }}
                              />
                            ) : (
                              <i className="bi bi-phone text-secondary fs-5" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="fw-semibold text-truncate" style={{ maxWidth: 320 }}>
                              {p.name}
                            </div>
                            <small className="text-secondary">Mã #{p.id}</small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <Badge bg="secondary-subtle" text="secondary" pill className="px-3 py-2 fw-medium">
                          {p.brand_name || "—"}
                        </Badge>
                      </td>

                      <td className="text-end admin-money text-nowrap">
                        {formatVnd(p.price)}
                      </td>

                      <td className="text-end">
                        <Badge bg={`${stockTone}-subtle`} text={stockTone} pill className="px-3 py-2">
                          {stockLabel}
                        </Badge>
                      </td>

                      <td className="text-center">
                        <StatusBadge status={p.status === "inactive" ? "inactive" : "active"} />
                      </td>

                      <td className="pe-4 text-end text-nowrap">
                        <div className="d-inline-flex gap-2">
                          {p.slug && (
                            <Link
                              to={`/products/${p.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-sm btn-outline-secondary apple-btn-pill px-3"
                              title="Xem trên cửa hàng"
                            >
                              <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                            </Link>
                          )}
                          {canManageProducts && (
                            <>
                              <Link
                                to={`/admin/products/${p.id}/edit`}
                                className="btn btn-sm btn-outline-primary apple-btn-pill px-3"
                                title="Chỉnh sửa điện thoại"
                              >
                                <i className="bi bi-pencil-square me-1" aria-hidden="true" />
                                Sửa
                              </Link>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline-danger"
                                className="apple-btn-pill px-3"
                                title="Xóa điện thoại"
                                onClick={() => setDeleteTarget(p)}
                              >
                                <i className="bi bi-trash3 me-1" aria-hidden="true" />
                                Xóa
                              </Button>
                            </>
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

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        show={Boolean(deleteTarget)}
        onHide={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        centered
      >
        <Modal.Header closeButton={!deleting}>
          <Modal.Title className="h6 fw-bold">
            <i className="bi bi-trash3 text-danger me-2" aria-hidden="true" />
            Xác nhận xóa sản phẩm
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-2">
            Bạn có chắc chắn muốn xóa <strong>{deleteTarget?.name}</strong>{" "}
            <span className="text-secondary">(Mã #{deleteTarget?.id})</span>?
          </p>
          <small className="text-secondary d-block">
            Nếu sản phẩm chưa phát sinh đơn hàng sẽ được xóa vĩnh viễn khỏi hệ thống; nếu đã có trong đơn hàng sẽ tự động chuyển sang trạng thái Ngừng bán.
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
            onClick={() => void confirmDeleteProduct()}
          >
            {deleting ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Đang xóa...
              </>
            ) : (
              <>
                <i className="bi bi-trash3 me-2" aria-hidden="true" />
                Xác nhận xóa
              </>
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
}
