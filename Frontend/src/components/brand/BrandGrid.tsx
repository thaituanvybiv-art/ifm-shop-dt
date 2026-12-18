import { Col, Row } from "react-bootstrap";
import type { Brand } from "../../types/brand";
import { BrandLogoMark } from "../BrandLogos";
import "./BrandGrid.css";

interface BrandGridProps {
  brands: Brand[];
  selectedBrandId: string;
  onSelectBrand: (brandId: number) => void;
}

function makeSlug(brand: Brand): string {
  const value = brand.slug?.trim() || brand.name;
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLocaleLowerCase("vi")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function BrandGrid({ brands, selectedBrandId, onSelectBrand }: BrandGridProps) {
  return (
    <Row className="brand-grid g-2 g-md-3">
      {brands.map((brand) => {
        const slug = makeSlug(brand);
        const selected = selectedBrandId === String(brand.id);
        return (
          <Col xs={6} sm={4} md={3} key={brand.id}>
            <button
              type="button"
              className={`brand-grid-tile${selected ? " is-selected" : ""}`}
              onClick={() => onSelectBrand(brand.id)}
              aria-pressed={selected}
              aria-label={`${selected ? "Bỏ lọc hãng" : "Lọc sản phẩm hãng"} ${brand.name}`}
              title={brand.name}
            >
              <BrandLogoMark slug={slug} name={brand.name} />
            </button>
          </Col>
        );
      })}
    </Row>
  );
}
