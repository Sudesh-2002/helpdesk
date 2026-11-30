export function fmtDuration(ms) {
  if (ms == null) return "—";
  const m = Math.round(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export const fmtPercent = (v) => (v == null ? "—" : `${Math.round(v * 100)}%`);