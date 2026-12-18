import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Badge, Container } from "react-bootstrap";
import ProductCard from "./ProductCard";
import type { Product } from "../../types/product";
import "./ProductShelf.css";

interface ProductShelfProps {
  id: string;
  variant: "sale" | "best" | "new";
  eyebrow: string;
  title: string;
  description: string;
  icon: string;
  products: Product[];
  highlight?: string;
  ctaTo?: string;
  ctaLabel?: string;
  /** Nếu có, khối vẫn hiển thị với thông báo này khi chưa có sản phẩm. */
  emptyText?: string;
}

/** Khối trưng bày sản phẩm có trượt ngang mượt mà cho trang chủ (giảm giá / bán chạy / hàng mới). */
export default function ProductShelf({
  id,
  variant,
  eyebrow,
  title,
  description,
  icon,
  products,
  highlight,
  ctaTo = "/products",
  ctaLabel = "Xem tất cả",
  emptyText,
}: ProductShelfProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ active: boolean; startX: number; startScrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const suppressClickRef = useRef(false);

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [pageCount, setPageCount] = useState(1);
  const [activePage, setActivePage] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const syncScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 8);
    setCanNext(maxScroll - el.scrollLeft > 8);

    if (maxScroll <= 8 || el.clientWidth <= 0) {
      setPageCount(1);
      setActivePage(0);
    } else {
      const pages = Math.max(2, Math.ceil(el.scrollWidth / el.clientWidth));
      const ratio = el.scrollLeft / maxScroll;
      setPageCount(pages);
      setActivePage(Math.min(pages - 1, Math.round(ratio * (pages - 1))));
    }
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const frame = window.requestAnimationFrame(syncScrollState);
    el.addEventListener("scroll", syncScrollState, { passive: true });
    window.addEventListener("resize", syncScrollState);
    return () => {
      window.cancelAnimationFrame(frame);
      el.removeEventListener("scroll", syncScrollState);
      window.removeEventListener("resize", syncScrollState);
    };
  }, [products.length, syncScrollState]);

  function scrollByDirection(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.86));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  function jumpToPage(pageIndex: number) {
    const el = trackRef.current;
    if (!el || pageCount <= 1) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const targetLeft = (pageIndex / (pageCount - 1)) * maxScroll;
    el.scrollTo({ left: targetLeft, behavior: "smooth" });
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button")) return;
    const el = trackRef.current;
    if (!el) return;

    dragState.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    suppressClickRef.current = false;
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragState.current.active) return;
    const el = trackRef.current;
    if (!el) return;
    const deltaX = event.clientX - dragState.current.startX;
    if (!dragState.current.moved && Math.abs(deltaX) > 6) {
      dragState.current.moved = true;
      suppressClickRef.current = true;
      setIsDragging(true);
    }
    if (dragState.current.moved) {
      el.scrollLeft = dragState.current.startScrollLeft - deltaX;
    }
  }

  function finishDrag() {
    if (!dragState.current.active) return;
    dragState.current.active = false;
    if (isDragging) setIsDragging(false);
    if (suppressClickRef.current) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (suppressClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  if (products.length === 0 && !emptyText) return null;

  const isScrollable = canPrev || canNext;

  return (
    <section id={id} className={`home-shelf home-shelf--${variant}`} aria-labelledby={`${id}-title`}>
      <Container className="px-3 px-lg-4">
        <div className="home-shelf-panel">
          <div className="home-shelf-head d-flex flex-wrap align-items-end justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
              <span className="home-shelf-icon" aria-hidden="true">
                <i className={`bi ${icon}`} />
              </span>
              <div>
                <span className="home-shelf-eyebrow">{eyebrow}</span>
                <h2 id={`${id}-title`} className="home-shelf-title">{title}</h2>
                <p className="home-shelf-desc mb-0">{description}</p>
              </div>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2">
              {highlight && (
                <Badge pill className="home-shelf-highlight">{highlight}</Badge>
              )}

              {products.length > 0 && isScrollable && (
                <div className="shelf-nav-group" aria-label={`Điều hướng ${title}`}>
                  <button
                    type="button"
                    className="shelf-nav-btn"
                    aria-label={`Trượt trái — ${title}`}
                    disabled={!canPrev}
                    onClick={() => scrollByDirection(-1)}
                  >
                    <i className="bi bi-chevron-left" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="shelf-nav-btn"
                    aria-label={`Trượt phải — ${title}`}
                    disabled={!canNext}
                    onClick={() => scrollByDirection(1)}
                  >
                    <i className="bi bi-chevron-right" aria-hidden="true" />
                  </button>
                </div>
              )}

              <Link to={ctaTo} className="btn apple-btn-pill home-shelf-cta px-3">
                {ctaLabel}
                <i className="bi bi-arrow-right ms-2" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {products.length === 0 ? (
            <div className="home-shelf-empty">
              <i className="bi bi-tags" aria-hidden="true" />
              <p className="mb-0">{emptyText}</p>
            </div>
          ) : (
            <div className="shelf-carousel">
              <button
                type="button"
                className={`shelf-float-btn shelf-float-btn--prev ${canPrev ? "is-visible" : ""}`}
                aria-label={`Xem sản phẩm trước — ${title}`}
                tabIndex={canPrev ? 0 : -1}
                onClick={() => scrollByDirection(-1)}
              >
                <i className="bi bi-chevron-left" aria-hidden="true" />
              </button>

              <div
                className={`shelf-track ${isDragging ? "is-dragging" : ""}`}
                ref={trackRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                onPointerLeave={finishDrag}
                onClickCapture={handleClickCapture}
              >
                {products.map((product, index) => (
                  <div className="shelf-slide" key={`${variant}-${product.id}`}>
                    {variant === "best" && (
                      <div className="home-rank" aria-label={`Hạng ${index + 1}`}>
                        <i className="bi bi-trophy-fill me-1" aria-hidden="true" />
                        Top {index + 1}
                      </div>
                    )}
                    {variant === "new" && (
                      <div className="home-new-pill">
                        <i className="bi bi-stars" aria-hidden="true" />
                        Mới về
                      </div>
                    )}
                    <div className="flex-grow-1">
                      <ProductCard product={product} />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className={`shelf-float-btn shelf-float-btn--next ${canNext ? "is-visible" : ""}`}
                aria-label={`Xem sản phẩm tiếp theo — ${title}`}
                tabIndex={canNext ? 0 : -1}
                onClick={() => scrollByDirection(1)}
              >
                <i className="bi bi-chevron-right" aria-hidden="true" />
              </button>

              {pageCount > 1 && (
                <div className="shelf-dots" role="tablist" aria-label={`Trang trượt ${title}`}>
                  {Array.from({ length: pageCount }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={activePage === idx}
                      aria-label={`Trang ${idx + 1}`}
                      className={`shelf-dot ${activePage === idx ? "is-active" : ""}`}
                      onClick={() => jumpToPage(idx)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="text-center mt-4 d-md-none">
            <Link to={ctaTo} className="btn btn-outline-primary apple-btn-pill px-4">
              {ctaLabel}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
