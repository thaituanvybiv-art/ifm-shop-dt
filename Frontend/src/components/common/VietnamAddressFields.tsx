import { useEffect, useMemo, useState } from "react";
import { Col, Form } from "react-bootstrap";
import SearchableSelect from "./SearchableSelect";
import {
  fetchDistrictsByProvince,
  fetchWardsByDistrict,
  findProvinceByName,
  normalizeVietnamese,
  VIETNAM_PROVINCES,
  type DivisionOption,
} from "../../data/vietnamLocations";

interface VietnamAddressFieldsProps {
  idPrefix: string;
  province: string;
  district: string;
  ward: string;
  addressLine: string;
  onProvinceChange: (value: string) => void;
  onDistrictChange: (value: string) => void;
  onWardChange: (value: string) => void;
  onAddressLineChange: (value: string) => void;
}

const PROVINCE_OPTIONS = VIETNAM_PROVINCES.map((p) => ({
  value: p.name,
  label: p.name,
  keywords: p.aliases,
}));

export default function VietnamAddressFields({
  idPrefix,
  province,
  district,
  ward,
  addressLine,
  onProvinceChange,
  onDistrictChange,
  onWardChange,
  onAddressLineChange,
}: VietnamAddressFieldsProps) {
  const [districts, setDistricts] = useState<DivisionOption[]>([]);
  const [wards, setWards] = useState<DivisionOption[]>([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingWards, setLoadingWards] = useState(false);

  const matchedProvince = useMemo(() => findProvinceByName(province), [province]);
  const provinceCode = matchedProvince?.code ?? null;

  useEffect(() => {
    if (!provinceCode) return;
    let cancelled = false;
    fetchDistrictsByProvince(provinceCode)
      .then((list) => {
        if (!cancelled) setDistricts(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingDistricts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [provinceCode]);

  const activeDistricts = useMemo(() => (provinceCode ? districts : []), [provinceCode, districts]);

  const matchedDistrict = useMemo(() => {
    if (!district.trim() || activeDistricts.length === 0) return undefined;
    const norm = normalizeVietnamese(district);
    return activeDistricts.find((d) => normalizeVietnamese(d.name) === norm);
  }, [district, activeDistricts]);

  const districtCode = matchedDistrict?.code ?? null;

  useEffect(() => {
    if (!districtCode) return;
    let cancelled = false;
    fetchWardsByDistrict(districtCode)
      .then((list) => {
        if (!cancelled) setWards(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingWards(false);
      });
    return () => {
      cancelled = true;
    };
  }, [districtCode]);

  const activeWards = useMemo(() => (districtCode ? wards : []), [districtCode, wards]);

  const districtOptions = useMemo(
    () => activeDistricts.map((d) => ({ value: d.name, label: d.name })),
    [activeDistricts],
  );

  const wardOptions = useMemo(
    () => activeWards.map((w) => ({ value: w.name, label: w.name })),
    [activeWards],
  );

  function handleProvinceSelect(nextProvince: string) {
    const prevCode = findProvinceByName(province)?.code ?? null;
    const nextCode = findProvinceByName(nextProvince)?.code ?? null;
    onProvinceChange(nextProvince);
    if (nextCode !== prevCode) {
      onDistrictChange("");
      onWardChange("");
      setDistricts([]);
      setWards([]);
      if (nextCode) setLoadingDistricts(true);
    }
  }

  function handleDistrictSelect(nextDistrict: string) {
    onDistrictChange(nextDistrict);
    const nextDistCode = activeDistricts.find(
      (d) => normalizeVietnamese(d.name) === normalizeVietnamese(nextDistrict),
    )?.code;
    if (nextDistCode !== districtCode) {
      onWardChange("");
      setWards([]);
      if (nextDistCode) setLoadingWards(true);
    }
  }

  return (
    <>
      <Col xs={12} md={4}>
        <Form.Label htmlFor={`${idPrefix}-province`}>
          Tỉnh / Thành phố <span className="text-danger">*</span>
        </Form.Label>
        <SearchableSelect
          id={`${idPrefix}-province`}
          required
          value={province}
          options={PROVINCE_OPTIONS}
          placeholder="Gõ hoặc chọn tỉnh/thành..."
          emptyText="Không tìm thấy tỉnh/thành phố."
          onChange={handleProvinceSelect}
        />
      </Col>

      <Col xs={12} md={4}>
        <Form.Label htmlFor={`${idPrefix}-district`}>Quận / Huyện</Form.Label>
        <SearchableSelect
          id={`${idPrefix}-district`}
          value={district}
          options={districtOptions}
          loading={loadingDistricts}
          placeholder={provinceCode ? "Gõ hoặc chọn quận/huyện..." : "Chọn tỉnh trước hoặc nhập..."}
          emptyText="Không có trong danh sách — bạn có thể tự nhập."
          onChange={handleDistrictSelect}
        />
      </Col>

      <Col xs={12} md={4}>
        <Form.Label htmlFor={`${idPrefix}-ward`}>Phường / Xã</Form.Label>
        <SearchableSelect
          id={`${idPrefix}-ward`}
          value={ward}
          options={wardOptions}
          loading={loadingWards}
          placeholder={districtCode ? "Gõ hoặc chọn phường/xã..." : "Chọn huyện trước hoặc nhập..."}
          emptyText="Không có trong danh sách — bạn có thể tự nhập."
          onChange={onWardChange}
        />
      </Col>

      <Col xs={12}>
        <Form.Label htmlFor={`${idPrefix}-address`}>
          Địa chỉ cụ thể <span className="text-danger">*</span>
        </Form.Label>
        <Form.Control
          id={`${idPrefix}-address`}
          required
          maxLength={300}
          autoComplete="street-address"
          placeholder="Số nhà, tên đường, tòa nhà..."
          value={addressLine}
          onChange={(e) => onAddressLineChange(e.target.value)}
        />
      </Col>
    </>
  );
}
