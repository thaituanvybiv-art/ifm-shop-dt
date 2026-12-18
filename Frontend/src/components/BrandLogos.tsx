import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface BrandLogoEntry {
  slug: string;
  name: string;
  renderSvg: () => ReactNode;
}

/**
 * Nguồn duy nhất cho toàn bộ inline SVG logo thương hiệu trên IFM Shop.
 * Dùng fill="currentColor" để tự động đồng bộ Light / Dark mode, không bao giờ chết ảnh.
 */
const BRAND_SVG_MAP: Record<string, () => ReactNode> = {
  apple: () => (
    <svg viewBox="0 0 24 28" height="24" fill="currentColor" aria-hidden="true">
      <path d="M19.66 14.87c-.03-2.92 2.38-4.33 2.49-4.4-1.36-1.99-3.48-2.25-4.23-2.28-1.78-.18-3.51 1.06-4.42 1.06-.92 0-2.32-1.04-3.82-1.01-1.95.03-3.77 1.15-4.78 2.91-2.06 3.57-.53 8.83 1.46 11.72.98 1.41 2.13 2.99 3.65 2.93 1.47-.06 2.02-.95 3.8-.95 1.77 0 2.28.95 3.82.92 1.59-.03 2.59-1.43 3.55-2.85 1.13-1.64 1.59-3.24 1.61-3.32-.04-.02-3.09-1.18-3.13-4.73zM16.75 6.32c.8-.98 1.35-2.33 1.2-3.68-1.16.05-2.59.78-3.42 1.75-.74.86-1.39 2.24-1.22 3.56 1.3.1 2.63-.66 3.44-1.63z" />
    </svg>
  ),
  samsung: () => (
    <svg viewBox="0 0 132 24" height="19" fill="currentColor" aria-hidden="true">
      <text
        x="66"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="800"
        fontSize="18"
        letterSpacing="2.4"
      >
        SAMSUNG
      </text>
    </svg>
  ),
  xiaomi: () => (
    <svg viewBox="0 0 36 36" height="24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11 2C5.2 2 2 5.2 2 11v14c0 5.8 3.2 9 9 9h14c5.8 0 9-3.2 9-9V11c0-5.8-3.2-9-9-9H11zm-2 8h10.2c2.5 0 4.3 1.6 4.3 4.2V25h-3.3V14.5c0-1-.6-1.6-1.6-1.6H12.3V25H9V10zm5.8 5.2h3.2V25h-3.2v-9.8zM25.6 10H29v15h-3.4V10z"
      />
    </svg>
  ),
  asus: () => (
    <svg viewBox="0 0 108 24" height="18" fill="currentColor" aria-hidden="true">
      <path d="M12.6 4.2L2 20h5.4l2.1-3.3h8.8v3.3h4.9V4.2H12.6zm5.7 9.1h-6.5l4.4-6.7h2.1v6.7zM32.4 9.5h15.2V4.2H31.8c-3.9 0-6.5 2-6.5 5.1 0 3 2.3 4.8 6.4 5.1l7.9.5c1.5.1 2.2.6 2.2 1.3 0 .8-.8 1.3-2.4 1.3H25.7V20h15.6c4.3 0 6.8-1.9 6.8-5.1 0-3-2.3-4.8-6.6-5.1l-7.8-.5c-1.5-.1-2.2-.5-2.2-1.2 0-.7.7-1.1 2.2-1.1zM56.2 4.2h-5.1v10.2c0 3.7 2.8 5.9 7.8 5.9h7.8c5 0 7.8-2.2 7.8-5.9V4.2h-5.1v9.7c0 1.8-1.1 2.8-3.2 2.8h-6.8c-2.1 0-3.2-1-3.2-2.8V4.2zm28.7 5.3h15.2V4.2H84.3c-3.9 0-6.5 2-6.5 5.1 0 3 2.3 4.8 6.4 5.1l7.9.5c1.5.1 2.2.6 2.2 1.3 0 .8-.8 1.3-2.4 1.3H78.2V20h15.6c4.3 0 6.8-1.9 6.8-5.1 0-3-2.3-4.8-6.6-5.1l-7.8-.5c-1.5-.1-2.2-.5-2.2-1.2 0-.7.7-1.1 2.2-1.1z" />
    </svg>
  ),
  dell: () => (
    <svg viewBox="0 0 92 26" height="20" fill="currentColor" aria-hidden="true">
      <path d="M2 4h11.2c6.2 0 10.6 3.8 10.6 9s-4.4 9-10.6 9H2V4zm5.6 4.4v9.2h5.2c3.2 0 5.3-1.8 5.3-4.6s-2.1-4.6-5.3-4.6H7.6z" />
      <g transform="translate(36 13) rotate(-28)">
        <path d="M-8 -8h16v3.7H-3.1v2.6h9.6v3.4h-9.6v2.6H8V8H-8V-8z" />
      </g>
      <path d="M51 4h5.6v13.4h9.2V22H51V4zm19 0h5.6v13.4h9.2V22H70V4z" />
    </svg>
  ),
  lg: () => (
    <svg viewBox="0 0 74 28" height="22" fill="currentColor" aria-hidden="true">
      <path d="M14 2C7.37 2 2 7.37 2 14s5.37 12 12 12 12-5.37 12-12S20.63 2 14 2zm0 21.6c-5.3 0-9.6-4.3-9.6-9.6S8.7 4.4 14 4.4c1.3 0 2.5.26 3.6.73l-.9 2.1A7.4 7.4 0 0 0 14 6.7a7.3 7.3 0 1 0 7.3 7.3v-.6h-6.6v-2.2h8.8v2.8c0 5.3-4.3 9.6-9.5 9.6zm-1.1-13.2v7.8h4.5v-2h-2.4v-5.8h-2.1zm-3.1.9a1.45 1.45 0 1 0 0 2.9 1.45 1.45 0 0 0 0-2.9z" />
      <path d="M35 6.5h4.2v12.2h8.4v3.3H35V6.5zm26.3 7.2h8.2v8.3h-3.1l-.4-1.8c-1.1 1.3-2.9 2.2-5.3 2.2-4.8 0-8.2-3.4-8.2-8.2S56 6 61.1 6c3.7 0 6.5 1.7 7.6 4.6l-3.8 1.4c-.6-1.6-2-2.5-3.8-2.5-2.7 0-4.4 1.9-4.4 4.7s1.7 4.8 4.6 4.8c2.2 0 3.7-1.1 4.1-2.8h-4.1v-2.5z" />
    </svg>
  ),
  sony: () => (
    <svg viewBox="0 0 102 24" height="18" fill="currentColor" aria-hidden="true">
      <text
        x="51"
        y="18.5"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="19.5"
        letterSpacing="3.8"
      >
        SONY
      </text>
    </svg>
  ),
  oppo: () => (
    <svg viewBox="0 0 100 24" height="19" fill="currentColor" aria-hidden="true">
      <text
        x="50"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="700"
        fontSize="20"
        letterSpacing="2.2"
      >
        oppo
      </text>
    </svg>
  ),
  vivo: () => (
    <svg viewBox="0 0 92 24" height="19" fill="currentColor" aria-hidden="true">
      <text
        x="46"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="800"
        fontSize="20"
        letterSpacing="1.8"
      >
        vivo
      </text>
    </svg>
  ),
  realme: () => (
    <svg viewBox="0 0 112 24" height="18" fill="currentColor" aria-hidden="true">
      <text
        x="56"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="700"
        fontSize="18.5"
        letterSpacing="1.2"
      >
        realme
      </text>
    </svg>
  ),
  huawei: () => (
    <svg viewBox="0 0 116 24" height="18" fill="currentColor" aria-hidden="true">
      <text
        x="58"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="800"
        fontSize="17"
        letterSpacing="2.2"
      >
        HUAWEI
      </text>
    </svg>
  ),
  "google-pixel": () => (
    <svg viewBox="0 0 120 24" height="18" fill="currentColor" aria-hidden="true">
      <text
        x="60"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="700"
        fontSize="17.5"
        letterSpacing="0.8"
      >
        Google Pixel
      </text>
    </svg>
  ),
  oneplus: () => (
    <svg viewBox="0 0 116 24" height="18" fill="currentColor" aria-hidden="true">
      <text
        x="58"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="800"
        fontSize="17"
        letterSpacing="1.6"
      >
        ONEPLUS
      </text>
    </svg>
  ),
  motorola: () => (
    <svg viewBox="0 0 120 24" height="18" fill="currentColor" aria-hidden="true">
      <text
        x="60"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="700"
        fontSize="17"
        letterSpacing="1.2"
      >
        motorola
      </text>
    </svg>
  ),
  nothing: () => (
    <svg viewBox="0 0 118 24" height="17" fill="currentColor" aria-hidden="true">
      <text
        x="59"
        y="18"
        textAnchor="middle"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontWeight="700"
        fontSize="17"
        letterSpacing="2.4"
      >
        NOTHING
      </text>
    </svg>
  ),
  anker: () => (
    <svg viewBox="0 0 104 24" height="18" fill="currentColor" aria-hidden="true">
      <text
        x="52"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="800"
        fontSize="18"
        letterSpacing="2.2"
      >
        ANKER
      </text>
    </svg>
  ),
};

const FEATURED_BRAND_LOGOS: BrandLogoEntry[] = [
  { slug: "apple", name: "Apple", renderSvg: BRAND_SVG_MAP.apple },
  { slug: "samsung", name: "Samsung", renderSvg: BRAND_SVG_MAP.samsung },
  { slug: "xiaomi", name: "Xiaomi", renderSvg: BRAND_SVG_MAP.xiaomi },
  { slug: "asus", name: "ASUS", renderSvg: BRAND_SVG_MAP.asus },
  { slug: "dell", name: "Dell", renderSvg: BRAND_SVG_MAP.dell },
  { slug: "lg", name: "LG", renderSvg: BRAND_SVG_MAP.lg },
  { slug: "sony", name: "Sony", renderSvg: BRAND_SVG_MAP.sony },
];

/** Component tái sử dụng để hiển thị logo SVG đồng nhất cho mọi thương hiệu trên toàn web. */
export function BrandLogoMark({ slug, name }: { slug: string; name: string }) {
  const key = slug.trim().toLowerCase();
  const render = BRAND_SVG_MAP[key];
  if (render) {
    return <span className="ifm-brand-logo-svg">{render()}</span>;
  }
  return (
    <svg viewBox="0 0 120 24" height="18" fill="currentColor" aria-hidden="true">
      <text
        x="60"
        y="18"
        textAnchor="middle"
        fontFamily="'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif"
        fontWeight="700"
        fontSize="16.5"
        letterSpacing="1.4"
      >
        {name.toUpperCase()}
      </text>
    </svg>
  );
}

interface BrandLogosProps {
  selectedSlug?: string;
}

export default function BrandLogos({ selectedSlug }: BrandLogosProps) {
  return (
    <div className="ifm-brand-logo-grid" role="list" aria-label="Thương hiệu nổi bật">
      {FEATURED_BRAND_LOGOS.map((brand) => {
        const isActive = selectedSlug?.toLowerCase() === brand.slug;
        return (
          <Link
            key={brand.slug}
            to={`/products?brand=${brand.slug}`}
            role="listitem"
            className={`ifm-brand-logo-tile ${isActive ? "is-active" : ""}`}
            aria-label={`Xem sản phẩm thương hiệu ${brand.name}`}
            title={brand.name}
          >
            <BrandLogoMark slug={brand.slug} name={brand.name} />
          </Link>
        );
      })}
    </div>
  );
}
