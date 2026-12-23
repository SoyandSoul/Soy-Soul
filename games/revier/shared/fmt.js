const nf = (n, d) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = v => (v === 0 ? "0" : v < 0.01 ? "< 0,01" : v < 1 ? nf(v, 2) : v < 10 ? nf(v, 1) : nf(v, 0)) + " %";
export const area = m2 => m2 >= 1e6 ? nf(m2 / 1e6, 2) + " km²" : m2 >= 1e4 ? nf(m2 / 1e4, 1) + " ha" : nf(Math.round(m2), 0) + " m²";
export const dist = m => m >= 1000 ? nf(m / 1000, 1) + " km" : Math.round(m) + " m";
export function ago(t) {
  const s = (Date.now() - new Date(t).getTime()) / 1000;
  if (s < 60) return "gerade eben"; if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`; if (s < 86400) return `vor ${Math.floor(s / 3600)} Std.`;
  const d = Math.floor(s / 86400); return d === 1 ? "gestern" : `vor ${d} Tagen`;
}
export const monthName = m => new Date(m + "-15").toLocaleDateString("de-DE", { month: "long", year: "numeric" });
export function daysLeft() { const n = new Date(), e = new Date(n.getFullYear(), n.getMonth() + 1, 1); return Math.ceil((e - n) / 864e5); }
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function ink(hex) { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b > .42 ? "#14202e" : "#ffffff"; }
