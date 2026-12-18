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
  createAdminNews,
  deleteAdminNews,
  getAdminNews,
  updateAdminNews,
  uploadAdminProductImage,
} from "../../../services/adminService";
import { resolveImageUrl } from "../../../utils/imageUrl";

interface AdminNewsArticle {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  source_name: string;
  source_url: string;
  image_url: string;
  read_minutes: number;
  is_featured: boolean;
  status: "published" | "draft";
  view_count: number;
  published_at: string;
  content: string[];
}

interface NewsDraft {
  title: string;
  slug: string;
  category: string;
  author: string;
  source_name: string;
  source_url: string;
  image_url: string;
  read_minutes: string;
  published_at: string;
  status: "published" | "draft";
  is_featured: boolean;
  excerpt: string;
  contentText: string;
}

const DEFAULT_CATEGORIES = ["So sánh", "Đánh giá", "Công nghệ", "Tư vấn", "Thủ thuật", "Khuyến mãi"];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function emptyDraft(): NewsDraft {
  return {
    title: "",
    slug: "",
    category: "Công nghệ",
    author: "Ban Biên Tập IFM",
    source_name: "",
    source_url: "",
    image_url: "",
    read_minutes: "5",
    published_at: todayIso(),
    status: "published",
    is_featured: false,
    excerpt: "",
    contentText: "",
  };
}

export default function AdminNewsPage() {
  const [rows, setRows] = useState<AdminNewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<NewsDraft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminNewsArticle | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getAdminNews()
      .then((data) => {
        if (!cancelled) {
          setRows(data as AdminNewsArticle[]);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Không tải được danh sách tin tức.");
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
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.title.toLocaleLowerCase("vi").includes(q) ||
        row.category.toLocaleLowerCase("vi").includes(q) ||
        row.author.toLocaleLowerCase("vi").includes(q) ||
        row.slug.toLocaleLowerCase("vi").includes(q)
      );
    });
  }, [rows, query, statusFilter]);

  const publishedCount = useMemo(() => rows.filter((r) => r.status === "published").length, [rows]);
  const draftCount = useMemo(() => rows.filter((r) => r.status === "draft").length, [rows]);
  const totalViews = useMemo(() => rows.reduce((sum, r) => sum + Number(r.view_count ?? 0), 0), [rows]);

  function openCreate() {
    setEditingId(null);
    setDraft(emptyDraft());
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  function openEdit(row: AdminNewsArticle) {
    setEditingId(row.id);
    setDraft({
      title: row.title,
      slug: row.slug,
      category: row.category,
      author: row.author,
      source_name: row.source_name || "",
      source_url: row.source_url || "",
      image_url: row.image_url,
      read_minutes: String(row.read_minutes ?? 5),
      published_at: row.published_at || todayIso(),
      status: row.status === "draft" ? "draft" : "published",
      is_featured: Boolean(row.is_featured),
      excerpt: row.excerpt,
      contentText: (row.content ?? []).join("\n\n"),
    });
    setError("");
    setNotice("");
    setFormOpen(true);
  }

  async function handleImageUpload(file?: File | null) {
    if (!file) return;
    setUploadingImage(true);
    setError("");
    try {
      const uploadedUrl = await uploadAdminProductImage(file);
      setDraft((c) => ({ ...c, image_url: uploadedUrl }));
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không tải được ảnh đại diện lên.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const paragraphs = draft.contentText
      .split(/\r?\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (draft.title.trim().length < 5) {
      setError("Tiêu đề bài viết phải có ít nhất 5 ký tự.");
      return;
    }
    if (draft.excerpt.trim().length < 10) {
      setError("Tóm tắt bài viết phải có ít nhất 10 ký tự.");
      return;
    }
    if (!draft.image_url.trim()) {
      setError("Vui lòng nhập URL ảnh đại diện hoặc tải ảnh lên.");
      return;
    }
    if (paragraphs.length === 0) {
      setError("Vui lòng nhập nội dung bài viết.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        title: draft.title.trim(),
        slug: draft.slug.trim() || undefined,
        category: draft.category.trim(),
        author: draft.author.trim() || "Ban Biên Tập IFM",
        source_name: draft.source_name.trim(),
        source_url: draft.source_url.trim(),
        image_url: draft.image_url.trim(),
        read_minutes: Number(draft.read_minutes) || 5,
        published_at: draft.published_at || todayIso(),
        status: draft.status,
        is_featured: draft.is_featured,
        excerpt: draft.excerpt.trim(),
        content: paragraphs,
      };
      if (editingId) {
        await updateAdminNews(editingId, payload);
        setNotice(`Đã cập nhật bài viết “${payload.title}”.`);
      } else {
        await createAdminNews(payload);
        setNotice(`Đã đăng bài viết mới “${payload.title}”.`);
      }
      setFormOpen(false);
      setReloadTick((t) => t + 1);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không thể lưu bài viết.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(row: AdminNewsArticle) {
    const nextStatus = row.status === "published" ? "draft" : "published";
    setBusyId(row.id);
    setError("");
    try {
      await updateAdminNews(row.id, { status: nextStatus });
      setNotice(
        nextStatus === "published"
          ? `Đã xuất bản bài viết “${row.title}”.`
          : `Đã chuyển bài viết “${row.title}” sang bản nháp.`,
      );
      setReloadTick((t) => t + 1);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không cập nhật được trạng thái bài viết.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await deleteAdminNews(deleteTarget.id);
      setNotice(`Đã xóa bài viết “${deleteTarget.title}”.`);
      setDeleteTarget(null);
      setReloadTick((t) => t + 1);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Không thể xóa bài viết.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminLayout title="Quản lý tin tức">
      <section className="admin-hero-banner mb-4">
        <Row className="align-items-center g-3">
          <Col xs={12} lg>
            <h2 className="admin-hero-title mb-1">Tin tức & Bài viết công nghệ</h2>
            <p className="text-secondary mb-0">
              Đăng bài viết mới, quản lý chuyên mục, bài nổi bật và trạng thái xuất bản trên trang Tin tức IFM Shop.
            </p>
          </Col>
          <Col xs={12} lg="auto">
            <Button variant="primary" className="apple-btn-pill px-4" onClick={openCreate}>
              <i className="bi bi-plus-lg me-2" aria-hidden="true" />
              Đăng bài viết mới
            </Button>
          </Col>
        </Row>
      </section>

      <Row className="g-3 mb-4">
        <Col xs={6} md={3}>
          <AdminStat label="Tổng bài viết" value={loading ? "..." : rows.length} icon="bi-newspaper" tone="primary" />
        </Col>
        <Col xs={6} md={3}>
          <AdminStat label="Đang xuất bản" value={loading ? "..." : publishedCount} icon="bi-check-circle" tone="success" />
        </Col>
        <Col xs={6} md={3}>
          <AdminStat label="Bản nháp" value={loading ? "..." : draftCount} icon="bi-file-earmark-text" tone="warning" />
        </Col>
        <Col xs={6} md={3}>
          <AdminStat
            label="Tổng lượt xem"
            value={loading ? "..." : totalViews.toLocaleString("vi-VN")}
            icon="bi-eye"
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
              <h3 className="h6 fw-bold mb-0">Danh sách bài viết ({filteredRows.length})</h3>
            </Col>
            <Col xs={12} sm={5} md={3}>
              <Form.Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | "published" | "draft")}
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="published">Đang xuất bản</option>
                <option value="draft">Bản nháp</option>
              </Form.Select>
            </Col>
            <Col xs={12} sm={7} md={4}>
              <InputGroup>
                <InputGroup.Text>
                  <i className="bi bi-search" aria-hidden="true" />
                </InputGroup.Text>
                <Form.Control
                  placeholder="Tìm tiêu đề, chuyên mục, tác giả..."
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
                <Placeholder xs={12} className="mb-2 rounded" style={{ height: 52 }} />
                <Placeholder xs={12} className="mb-2 rounded" style={{ height: 52 }} />
                <Placeholder xs={12} className="rounded" style={{ height: 52 }} />
              </Placeholder>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="p-4">
              <AdminEmptyState
                icon="bi-newspaper"
                title="Chưa có bài viết phù hợp"
                description="Bấm “Đăng bài viết mới” để tạo bài viết đầu tiên cho trang Tin tức."
              />
            </div>
          ) : (
            <div className="table-responsive">
              <Table hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th className="ps-4" style={{ minWidth: 320 }}>Bài viết</th>
                    <th>Chuyên mục</th>
                    <th>Ngày đăng</th>
                    <th className="text-center">Lượt xem</th>
                    <th className="text-center">Trạng thái</th>
                    <th className="text-end pe-4">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row) => (
                    <tr key={row.id}>
                      <td className="ps-4">
                        <div className="d-flex align-items-center gap-3">
                          <img
                            src={resolveImageUrl(row.image_url) ?? ""}
                            alt={row.title}
                            className="rounded-3 border bg-white flex-shrink-0"
                            style={{ width: 64, height: 48, objectFit: "cover" }}
                          />
                          <div className="min-w-0">
                            <div className="fw-semibold text-truncate" style={{ maxWidth: 360 }}>
                              {row.title}
                            </div>
                            <div className="small text-secondary text-truncate" style={{ maxWidth: 360 }}>
                              {row.author} · {row.read_minutes} phút đọc
                              {row.is_featured && (
                                <Badge bg="warning" text="dark" pill className="ms-2">
                                  Nổi bật
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge bg="primary-subtle" text="primary" pill className="px-3 py-2">
                          {row.category}
                        </Badge>
                      </td>
                      <td className="small text-secondary">{row.published_at}</td>
                      <td className="text-center fw-semibold">{row.view_count.toLocaleString("vi-VN")}</td>
                      <td className="text-center">
                        <Badge
                          bg={row.status === "published" ? "success-subtle" : "secondary-subtle"}
                          text={row.status === "published" ? "success" : "secondary"}
                          pill
                          className="px-3 py-2"
                        >
                          {row.status === "published" ? "Đã xuất bản" : "Bản nháp"}
                        </Badge>
                      </td>
                      <td className="text-end pe-4">
                        <div className="d-inline-flex gap-2">
                          {row.status === "published" && (
                            <Link
                              to={`/news/${encodeURIComponent(row.slug)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-sm btn-outline-secondary apple-btn-pill px-3"
                              title="Xem bài viết ngoài cửa hàng"
                            >
                              <i className="bi bi-box-arrow-up-right" aria-hidden="true" />
                            </Link>
                          )}
                          <Button
                            size="sm"
                            variant="outline-secondary"
                            className="apple-btn-pill px-3"
                            disabled={busyId === row.id}
                            title={row.status === "published" ? "Chuyển về nháp" : "Xuất bản ngay"}
                            onClick={() => void toggleStatus(row)}
                          >
                            <i
                              className={`bi ${row.status === "published" ? "bi-eye-slash" : "bi-send"}`}
                              aria-hidden="true"
                            />
                          </Button>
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

      {/* CREATE / EDIT ARTICLE MODAL */}
      <Modal show={formOpen} onHide={() => setFormOpen(false)} size="lg" centered scrollable>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title className="h5 fw-bold">
              {editingId ? "Chỉnh sửa bài viết tin tức" : "Đăng bài viết tin tức mới"}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-grid gap-3">
            <Row className="g-3">
              <Col xs={12} md={8}>
                <Form.Label htmlFor="news-title">
                  Tiêu đề bài viết <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  id="news-title"
                  required
                  placeholder="VD: Đánh giá chi tiết iPhone 16 Pro Max sau 1 tháng sử dụng..."
                  value={draft.title}
                  onChange={(e) => setDraft((c) => ({ ...c, title: e.target.value }))}
                />
              </Col>
              <Col xs={12} md={4}>
                <Form.Label htmlFor="news-category">
                  Chuyên mục <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  id="news-category"
                  list="news-category-options"
                  required
                  value={draft.category}
                  onChange={(e) => setDraft((c) => ({ ...c, category: e.target.value }))}
                />
                <datalist id="news-category-options">
                  {DEFAULT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </Col>
            </Row>

            <Row className="g-3">
              <Col xs={12} md={6}>
                <Form.Label htmlFor="news-slug">Đường dẫn (Slug)</Form.Label>
                <Form.Control
                  id="news-slug"
                  placeholder="Để trống để tự tạo từ tiêu đề"
                  value={draft.slug}
                  onChange={(e) => setDraft((c) => ({ ...c, slug: e.target.value }))}
                />
              </Col>
              <Col xs={12} md={6}>
                <Form.Label htmlFor="news-author">Tác giả</Form.Label>
                <Form.Control
                  id="news-author"
                  value={draft.author}
                  onChange={(e) => setDraft((c) => ({ ...c, author: e.target.value }))}
                />
              </Col>
            </Row>

            <div>
              <Form.Label htmlFor="news-image">
                Ảnh đại diện bài viết <span className="text-danger">*</span>
              </Form.Label>
              <InputGroup>
                <Form.Control
                  id="news-image"
                  required
                  placeholder="Dán URL ảnh hoặc bấm Tải ảnh lên..."
                  value={draft.image_url}
                  onChange={(e) => setDraft((c) => ({ ...c, image_url: e.target.value }))}
                />
                <Form.Label
                  htmlFor="news-image-upload"
                  className={`btn btn-outline-primary mb-0 ${uploadingImage ? "disabled" : ""}`}
                >
                  {uploadingImage ? (
                    <Spinner animation="border" size="sm" />
                  ) : (
                    <>
                      <i className="bi bi-cloud-upload me-1" aria-hidden="true" />
                      Tải ảnh
                    </>
                  )}
                </Form.Label>
                <Form.Control
                  id="news-image-upload"
                  type="file"
                  className="d-none"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={uploadingImage}
                  onChange={(e) => {
                    const input = e.currentTarget as HTMLInputElement;
                    void handleImageUpload(input.files?.[0]);
                    input.value = "";
                  }}
                />
              </InputGroup>
              {draft.image_url && (
                <div className="mt-2">
                  <img
                    src={resolveImageUrl(draft.image_url) ?? ""}
                    alt="Xem trước ảnh bài viết"
                    className="rounded-3 border"
                    style={{ maxHeight: 140, objectFit: "cover" }}
                  />
                </div>
              )}
            </div>

            <div>
              <Form.Label htmlFor="news-excerpt">
                Tóm tắt ngắn (Excerpt) <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                id="news-excerpt"
                as="textarea"
                rows={2}
                required
                placeholder="Mô tả ngắn gọn nội dung chính hiển thị trên thẻ bài viết..."
                value={draft.excerpt}
                onChange={(e) => setDraft((c) => ({ ...c, excerpt: e.target.value }))}
              />
            </div>

            <div>
              <Form.Label htmlFor="news-content">
                Nội dung chi tiết <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                id="news-content"
                as="textarea"
                rows={7}
                required
                placeholder="Nhập nội dung bài viết. Mỗi lần xuống dòng sẽ tự tách thành một đoạn văn rõ ràng..."
                value={draft.contentText}
                onChange={(e) => setDraft((c) => ({ ...c, contentText: e.target.value }))}
              />
            </div>

            <Row className="g-3 align-items-end">
              <Col xs={6} md={3}>
                <Form.Label htmlFor="news-date">Ngày đăng</Form.Label>
                <Form.Control
                  id="news-date"
                  type="date"
                  value={draft.published_at}
                  onChange={(e) => setDraft((c) => ({ ...c, published_at: e.target.value }))}
                />
              </Col>
              <Col xs={6} md={3}>
                <Form.Label htmlFor="news-read">Phút đọc</Form.Label>
                <Form.Control
                  id="news-read"
                  type="number"
                  min={1}
                  max={60}
                  value={draft.read_minutes}
                  onChange={(e) => setDraft((c) => ({ ...c, read_minutes: e.target.value }))}
                />
              </Col>
              <Col xs={6} md={3}>
                <Form.Label htmlFor="news-status">Trạng thái</Form.Label>
                <Form.Select
                  id="news-status"
                  value={draft.status}
                  onChange={(e) => setDraft((c) => ({ ...c, status: e.target.value as "published" | "draft" }))}
                >
                  <option value="published">Xuất bản ngay</option>
                  <option value="draft">Lưu bản nháp</option>
                </Form.Select>
              </Col>
              <Col xs={6} md={3}>
                <Form.Check
                  id="news-featured"
                  type="switch"
                  label="Bài viết nổi bật"
                  checked={draft.is_featured}
                  onChange={(e) => setDraft((c) => ({ ...c, is_featured: e.target.checked }))}
                />
              </Col>
            </Row>

            <Row className="g-3">
              <Col xs={12} md={6}>
                <Form.Label htmlFor="news-source-name">Nguồn tham khảo (tùy chọn)</Form.Label>
                <Form.Control
                  id="news-source-name"
                  placeholder="VD: Tổng hợp VnExpress & Tinh tế"
                  value={draft.source_name}
                  onChange={(e) => setDraft((c) => ({ ...c, source_name: e.target.value }))}
                />
              </Col>
              <Col xs={12} md={6}>
                <Form.Label htmlFor="news-source-url">Link nguồn (tùy chọn)</Form.Label>
                <Form.Control
                  id="news-source-url"
                  type="url"
                  placeholder="https://..."
                  value={draft.source_url}
                  onChange={(e) => setDraft((c) => ({ ...c, source_url: e.target.value }))}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setFormOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={saving || uploadingImage}>
              {saving ? (
                <>
                  <Spinner animation="border" size="sm" className="me-2" />
                  Đang lưu...
                </>
              ) : editingId ? (
                "Lưu thay đổi"
              ) : (
                "Đăng bài viết"
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* DELETE CONFIRM MODAL */}
      <Modal show={Boolean(deleteTarget)} onHide={() => setDeleteTarget(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold">Xác nhận xóa bài viết</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Bạn có chắc chắn muốn xóa vĩnh viễn bài viết <strong>{deleteTarget?.title}</strong> không?
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setDeleteTarget(null)}>
            Hủy
          </Button>
          <Button variant="danger" onClick={() => void confirmDelete()} disabled={deleting}>
            {deleting ? <Spinner animation="border" size="sm" /> : "Xóa bài viết"}
          </Button>
        </Modal.Footer>
      </Modal>
    </AdminLayout>
  );
}
