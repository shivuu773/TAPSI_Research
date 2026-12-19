export function fmt(n: number, digits = 1): string {
  if (!Number.isFinite(n)) {
    return '-';
  }
  return n.toLocaleString('en-IN', { maximumFractionDigits: digits });
}

export function pct(n: number): string {
  if (!Number.isFinite(n)) {
    return '-';
  }
  return `${(n * 100).toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`;
}