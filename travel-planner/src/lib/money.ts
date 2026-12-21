export const CURRENCIES = ['KRW', 'JPY', 'USD', 'EUR', 'CNY', 'TWD', 'THB', 'VND', 'GBP'] as const;

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('ko-KR', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits: currency === 'KRW' || currency === 'JPY' || currency === 'VND' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString('ko-KR')} ${currency}`;
  }
}

/** 통화별로 따로 합산한다(환율 변환 없음). */
export function sumByCurrency(items: { cost?: number; currency?: string }[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const it of items) {
    if (typeof it.cost !== 'number' || !Number.isFinite(it.cost) || it.cost === 0) continue;
    const cur = it.currency || 'KRW';
    totals[cur] = (totals[cur] ?? 0) + it.cost;
  }
  return totals;
}

export function formatTotals(totals: Record<string, number>): string {
  const entries = Object.entries(totals);
  if (entries.length === 0) return '';
  return entries.map(([cur, amt]) => formatMoney(amt, cur)).join(' · ');
}
