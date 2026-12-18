export const VIETQR_CONFIG = {
  bankId: (import.meta.env.VITE_VIETQR_BANK_ID as string | undefined) || "MB",
  bankName: (import.meta.env.VITE_VIETQR_BANK_NAME as string | undefined) || "MB Bank (Ngân hàng Quân Đội)",
  accountNo: (import.meta.env.VITE_VIETQR_ACCOUNT_NO as string | undefined) || "1100311005",
  accountName: (import.meta.env.VITE_VIETQR_ACCOUNT_NAME as string | undefined) || "THAI TUAN VY",
  template: "compact2",
} as const;

export function buildVietQrUrl({ amount, orderNo }: { amount: number; orderNo: string }): string {
  const safeAmount = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  const memo = orderNo.trim() || "IFM SHOP";
  const params = new URLSearchParams({
    amount: String(safeAmount),
    addInfo: memo,
    accountName: VIETQR_CONFIG.accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(VIETQR_CONFIG.bankId)}-${encodeURIComponent(VIETQR_CONFIG.accountNo)}-${VIETQR_CONFIG.template}.png?${params.toString()}`;
}
