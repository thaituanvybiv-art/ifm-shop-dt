import { useEffect, useState } from "react";
import { Button, Card, Form } from "react-bootstrap";

export interface SpecRow {
  id: string;
  key: string;
  value: string;
}

interface ProductSpecsEditorProps {
  initialSpecs?: Record<string, string> | null;
  categorySlug?: string;
  onChange: (specs: Record<string, string>) => void;
}

const CATEGORY_SPEC_TEMPLATES: Record<string, { label: string; keys: string[] }> = {
  "dien-thoai": {
    label: "Mẫu Điện thoại",
    keys: ["Màn hình", "Chip xử lý", "RAM", "Bộ nhớ trong", "Camera sau", "Camera trước", "Pin & Sạc", "Hệ điều hành"],
  },
  laptop: {
    label: "Mẫu Laptop",
    keys: ["CPU", "GPU", "RAM", "Ổ cứng", "Màn hình", "Trọng lượng", "Pin", "Hệ điều hành"],
  },
  tivi: {
    label: "Mẫu Tivi",
    keys: ["Kích thước màn hình", "Độ phân giải", "Công nghệ màn hình", "Tần số quét", "Hệ điều hành", "Công suất loa", "Cổng kết nối"],
  },
  "phu-kien": {
    label: "Mẫu Phụ kiện",
    keys: ["Công suất tối đa", "Cổng kết nối", "Công nghệ", "Tương thích", "Thời lượng pin", "Trọng lượng"],
  },
};

function createRowId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function specsToRows(specs?: Record<string, string> | null): SpecRow[] {
  if (!specs || typeof specs !== "object") return [];
  return Object.entries(specs).map(([key, value]) => ({
    id: createRowId(),
    key,
    value: String(value ?? ""),
  }));
}

function rowsToSpecs(rows: SpecRow[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const row of rows) {
    const k = row.key.trim();
    const v = row.value.trim();
    if (k && v) {
      result[k] = v;
    }
  }
  return result;
}

export default function ProductSpecsEditor({
  initialSpecs,
  categorySlug,
  onChange,
}: ProductSpecsEditorProps) {
  const [rows, setRows] = useState<SpecRow[]>(() => specsToRows(initialSpecs));

  useEffect(() => {
    onChange(rowsToSpecs(rows));
  }, [rows, onChange]);

  function addEmptyRow() {
    setRows((current) => [...current, { id: createRowId(), key: "", value: "" }]);
  }

  function updateRow(id: string, field: "key" | "value", value: string) {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  }

  function removeRow(id: string) {
    setRows((current) => current.filter((row) => row.id !== id));
  }

  function applyTemplate(templateKey: string) {
    const template = CATEGORY_SPEC_TEMPLATES[templateKey];
    if (!template) return;
    setRows((current) => {
      const existingKeys = new Set(
        current.map((row) => row.key.trim().toLocaleLowerCase("vi")),
      );
      const added: SpecRow[] = template.keys
        .filter((key) => !existingKeys.has(key.toLocaleLowerCase("vi")))
        .map((key) => ({ id: createRowId(), key, value: "" }));
      return [...current, ...added];
    });
  }

  const normalizedSlug = (categorySlug ?? "").trim().toLowerCase();

  return (
    <Card className="admin-panel border-0 shadow-sm mt-4">
      <Card.Header className="bg-white p-4 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div>
          <h3 className="h6 fw-bold mb-1">
            Thông số kỹ thuật động ({rows.filter((r) => r.key.trim() && r.value.trim()).length})
          </h3>
          <small className="text-secondary">
            Linh hoạt theo từng ngành hàng (Điện thoại, Laptop, Tivi, Phụ kiện...). Các dòng để trống sẽ tự bỏ qua khi lưu.
          </small>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {Object.entries(CATEGORY_SPEC_TEMPLATES).map(([slug, tpl]) => (
            <Button
              key={slug}
              type="button"
              size="sm"
              variant={normalizedSlug === slug ? "primary" : "outline-secondary"}
              className="apple-btn-pill px-3"
              onClick={() => applyTemplate(slug)}
            >
              <i className="bi bi-magic me-1" aria-hidden="true" />
              {tpl.label}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline-primary"
            className="apple-btn-pill px-3"
            onClick={addEmptyRow}
          >
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            Thêm dòng
          </Button>
        </div>
      </Card.Header>

      <Card.Body className="p-4">
        {rows.length === 0 ? (
          <div className="text-center text-secondary small py-3">
            Chưa có thông số kỹ thuật. Chọn nhanh một mẫu ngành hàng ở trên hoặc bấm “Thêm dòng”.
          </div>
        ) : (
          <div className="d-grid gap-2">
            {rows.map((row) => (
              <div key={row.id} className="row g-2 align-items-center">
                <div className="col-12 col-md-4">
                  <Form.Control
                    size="sm"
                    placeholder="Tên thông số (VD: CPU, Màn hình...)"
                    value={row.key}
                    onChange={(e) => updateRow(row.id, "key", e.target.value)}
                  />
                </div>
                <div className="col-10 col-md-7">
                  <Form.Control
                    size="sm"
                    placeholder="Giá trị thông số (VD: Apple M3 8 nhân, 55 inch 4K...)"
                    value={row.value}
                    onChange={(e) => updateRow(row.id, "value", e.target.value)}
                  />
                </div>
                <div className="col-2 col-md-1 text-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline-danger"
                    aria-label="Xóa thông số"
                    onClick={() => removeRow(row.id)}
                  >
                    <i className="bi bi-trash" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card.Body>
    </Card>
  );
}
