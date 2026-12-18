import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Form,
  InputGroup,
  Modal,
  Placeholder,
  Row,
  Spinner,
  Table,
} from "react-bootstrap";
import AdminLayout from "../../../layouts/AdminLayout";
import { AdminEmptyState, AdminStat } from "../../../components/admin/AdminUI";
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminCategories,
  updateAdminCategory,
} from "../../../services/adminService";

interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  product_count: number;
}

interface CategoryDraft {
  name: string;
  slug: string;
}

const EMPTY_DRAFT: CategoryDraft = { name: "", slug: "" };

export default function AdminCategoryPage() {
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [query, setQuery] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<CategoryDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getAdminCategories()
      .then((data) => {
        if (!cancelled) {
          setRows(data as CategoryRow[]);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Không tải được danh sách danh mục.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("vi");
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.name.toLocaleLowerCase("vi").includes(q) ||
        row.slug.toLocaleLowerCase("vi").includes(q),
    );
  }, [rows, query]);

  const totalProducts = useMemo(
    () => rows.reduce((sum, item) => sum + Number(item.product_count ?? 0), 0),
    [rows],
  );

  const populatedCount = useMemo(
    () => rows.filter((item) => Number(item.product_count ?? 0) > 0).length,
    [rows],
  );

  function openCreate() {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function openEdit(row: CategoryRow) {
    setEditingId(row.id);
    setDraft({ name: row.name, slug: row.slug });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = draft.name.trim();
    const slug = draft.slug.trim();
    if (name.length < 2) {
      setError("Tên danh mục phải có ít nhất 2 ký tự.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = { name, slug: slug || undefined };
      if (editingId) {
        await updateAdminCategory(editingId, payload);
        setNotice(`Đã cập nhật danh mục “${name}”.`);
      } else {
        await createAdminCategory(payload);
        setNotice(`Đã thêm danh mục mới “${name}”.`);
      }
      setFormOpen(false);
      setReloadTick((t) => t + 1);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không thể lưu danh mục.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await deleteAdminCategory(deleteTarget.id);
      setNotice(`Đã xóa danh mục “${deleteTarget.name}”.`);
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không thể xóa danh mục.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminLayout title="Quản lý danh mục">
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <h2 className="admin-hero-title mb-1">Danh mục ngành hàng</h2>
            <p className="text-secondary mb-0">
              Quản lý và mở rộng các nhóm sản phẩm điện tử (Điện thoại, Laptop, Tivi, Phụ kiện, Máy tính bảng...).
            </p>
          </Col>
          <Col xs={12} lg="auto">
            <Button
              variant="primary"
              className="apple-btn-pill px-4"
              onClick={openCreate}
            >
              <i className="bi bi-plus-lg me-2" aria-hidden="true" />
              Thêm danh mục
            </Button>
          </Col>
        </Row>
      </section>

      <Row className="g-3 mb-4">
        <Col xs={12} md={4}>
          <AdminStat
            label="Tổng danh mục"
            value={loading ? "..." : rows.length}
            icon="bi-grid"
            tone="primary"
          />
        </Col>
        <Col xs={12} md={4}>
          <AdminStat
            label="Danh mục có sản phẩm"
            value={loading ? "..." : populatedCount}
            icon="bi-check2-circle"
            tone="success"
          />
        </Col>
        <Col xs={12} md={4}>
          <AdminStat
            label="Tổng sản phẩm đã phân loại"
            value={loading ? "..." : totalProducts}
            icon="bi-box-seam"
            tone="info"
          />
        </Col>
      </Row>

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

      <Card className="admin-panel">
        <Card.Header className="p-4">
          <Row className="g-3 align-items-center">
            <Col xs={12} md>
              <h3 className="h6 fw-bold mb-0">
                Danh sách danh mục ({filteredRows.length})
              </h3>
            </Col>
            <Col xs={12} md={5} lg={4}>
              <InputGroup>
                <InputGroup.Text>
                  <i className="bi bi-search" aria-hidden="true" />
                </InputGroup.Text>
                <Form.Control
                  placeholder="Tìm theo tên hoặc slug..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </InputGroup>
            </Col>
          </Row>
        </Card.Header>

        <Card.Body className="p-0">
          {loading ? (
            <div className="p-4">
              <Placeholder animation="glow">
                <Placeholder xs={12} className="mb-2 rounded" style={{ height: 42 }} />
                <Placeholder xs={12} className="mb-2 rounded" style={{ height: 42 }} />
                <Placeholder xs={12} className="rounded" style={{ height: 42 }} />
              </Placeholder>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="p-4">
              <AdminEmptyState
                icon="bi-grid"
                title="Chưa có danh mục phù hợp"
                description="Bấm “Thêm danh mục” để tạo ngành hàng sản phẩm mới."
              />
            </div>
          ) : (
            <div className="table-responsive">
              <Table hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th className="ps-4">ID</th>
                    <th>Tên danh mục</th>
                    <th>Đường dẫn (Slug)</th>
                    <th className="text-center">Số sản phẩm</th>
                    <th className="text-end pe-4">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => (
                    <tr key={row.id}>
                      <td className="ps-4 text-secondary">#{row.id}</td>
                      <td className="fw-semibold">{row.name}</td>
                      <td>
                        <code className="small">{row.slug}</code>
                      </td>
                      <td className="text-center">
                        <Badge
                          bg={Number(row.product_count) > 0 ? "primary-subtle" : "secondary-subtle"}
                          text={Number(row.product_count) > 0 ? "primary" : "secondary"}
                          pill
                          className="px-3 py-2"
                        >
                          {row.product_count} sản phẩm
                        </Badge>
                      </td>
                      <td className="text-end pe-4">
                        <div className="d-inline-flex gap-2">
                          <Link
                            to={`/products?category=${encodeURIComponent(row.slug)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm btn-outline-secondary apple-btn-pill px-3"
                            title="Xem ngoài cửa hàng"
                          >
                            <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                          </Link>
                          <Button
                            size="sm"
                            variant="outline-primary"
                            className="apple-btn-pill px-3"
                            onClick={() => openEdit(row)}
                          >
                            <i className="bi bi-pencil me-1" aria-hidden="true" />
                            Sửa
                          </Button>
                          <Button
                            size="sm"
                            variant="outline-danger"
                            className="apple-btn-pill px-3"
                            disabled={Number(row.product_count) > 0}
                            title={
                              Number(row.product_count) > 0
                                ? "Cần chuyển hết sản phẩm sang danh mục khác trước khi xóa"
                                : "Xóa danh mục"
                            }
                            onClick={() => setDeleteTarget(row)}
                          >
                            <i className="bi bi-trash" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* CREATE / EDIT MODAL */}
      <Modal show={formOpen} onHide={() => setFormOpen(false)} centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title className="h5 fw-bold">
              {editingId ? "Cập nhật danh mục" : "Thêm danh mục mới"}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-grid gap-3">
            <div>
              <Form.Label htmlFor="cat-name">
                Tên danh mục <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                id="cat-name"
                required
                placeholder="VD: Máy tính bảng, Đồng hồ thông minh, Loa..."
                value={draft.name}
                onChange={(e) => setDraft((c) => ({ ...c, name: e.target.value }))}
              />
            </div>
            <div>
              <Form.Label htmlFor="cat-slug">Đường dẫn (Slug)</Form.Label>
              <Form.Control
                id="cat-slug"
                placeholder="Để trống để tự tạo từ tên danh mục"
                value={draft.slug}
                onChange={(e) => setDraft((c) => ({ ...c, slug: e.target.value }))}
              />
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setFormOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Đang lưu...
                </>
              ) : editingId ? (
                "Lưu thay đổi"
              ) : (
                "Tạo danh mục"
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* DELETE CONFIRM MODAL */}
      <Modal show={Boolean(deleteTarget)} onHide={() => setDeleteTarget(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold">Xác nhận xóa danh mục</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Bạn có chắc chắn muốn xóa danh mục <strong>{deleteTarget?.name}</strong> không?
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setDeleteTarget(null)}>
            Hủy
          </Button>
          <Button variant="danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? <Spinner animation="border" size="sm" /> : "Xóa danh mục"}
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
}
