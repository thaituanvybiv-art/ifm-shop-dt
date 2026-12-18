export function formatPrice(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "Liên hệ";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Liên hệ";
  return amount.toLocaleString("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });
}
