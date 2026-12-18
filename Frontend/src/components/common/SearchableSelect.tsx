import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Form, Spinner } from "react-bootstrap";
import { normalizeVietnamese } from "../../data/vietnamLocations";
import "./SearchableSelect.css";

export interface SearchableOption {
  value: string;
  label: string;
  keywords?: string[];
}

interface SearchableSelectProps {
  id: string;
  value: string;
  options: SearchableOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  loading?: boolean;
  emptyText?: string;
  onChange: (value: string) => void;
}

export default function SearchableSelect({
  id,
  value,
  options,
  placeholder = "Gõ để tìm hoặc chọn...",
  required = false,
  disabled = false,
  loading = false,
  emptyText = "Không tìm thấy kết quả phù hợp.",
  onChange,
}: SearchableSelectProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState<string | null>(null);
  const [highlightedIdx, setHighlightedIdx] = useState(0);

  const inputValue = searchTerm !== null ? searchTerm : value;

  const filtered = useMemo(() => {
    const q = normalizeVietnamese(searchTerm ?? "");
    if (!q) return options;
    return options.filter((opt) => {
      if (normalizeVietnamese(opt.label).includes(q)) return true;
      if (opt.keywords?.some((kw) => normalizeVietnamese(kw).includes(q))) return true;
      return false;
    });
  }, [options, searchTerm]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSearchTerm(null);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function selectOption(opt: SearchableOption) {
    onChange(opt.value);
    setSearchTerm(null);
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (!open) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIdx((idx) => (filtered.length ? (idx + 1) % filtered.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIdx((idx) => (filtered.length ? (idx - 1 + filtered.length) % filtered.length : 0));
    } else if (event.key === "Enter" && filtered[highlightedIdx]) {
      event.preventDefault();
      selectOption(filtered[highlightedIdx]);
    } else if (event.key === "Escape") {
      setOpen(false);
      setSearchTerm(null);
    }
  }

  return (
    <div className="ss-wrap" ref={wrapRef}>
      <div className="ss-input-box">
        <Form.Control
          id={id}
          className="ss-input"
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={`${id}-listbox`}
          autoComplete="off"
          required={required}
          disabled={disabled}
          placeholder={placeholder}
          value={inputValue}
          onFocus={() => {
            setOpen(true);
            setHighlightedIdx(0);
          }}
          onChange={(e) => {
            const next = e.target.value;
            setSearchTerm(next);
            onChange(next);
            setOpen(true);
            setHighlightedIdx(0);
          }}
          onKeyDown={handleKeyDown}
        />

        <div className="ss-actions">
          {loading ? (
            <Spinner animation="border" size="sm" variant="primary" className="me-1" />
          ) : (
            <>
              {value && !disabled && (
                <button
                  type="button"
                  className="ss-icon-btn"
                  aria-label="Xóa lựa chọn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange("");
                    setSearchTerm("");
                    setOpen(true);
                  }}
                >
                  <i className="bi bi-x-lg" style={{ fontSize: "0.72rem" }} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="ss-icon-btn"
                aria-label={open ? "Đóng danh sách" : "Mở danh sách"}
                disabled={disabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOpen((prev) => !prev);
                  setSearchTerm(null);
                }}
              >
                <i className={`bi bi-chevron-down ss-chevron ${open ? "is-open" : ""}`} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>

      {open && !disabled && (
        <div id={`${id}-listbox`} role="listbox" className="ss-dropdown">
          {loading ? (
            <div className="ss-empty">
              <Spinner animation="border" size="sm" className="me-2" />
              Đang tải danh sách...
            </div>
          ) : filtered.length === 0 ? (
            <div className="ss-empty">{emptyText}</div>
          ) : (
            filtered.map((opt, idx) => {
              const isSelected = normalizeVietnamese(opt.value) === normalizeVietnamese(value);
              const isHighlighted = idx === highlightedIdx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`ss-option ${isSelected ? "is-selected" : ""} ${isHighlighted ? "is-highlighted" : ""}`}
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectOption(opt)}
                >
                  <span>{opt.label}</span>
                  {isSelected && <i className="bi bi-check-lg flex-shrink-0" aria-hidden="true" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
