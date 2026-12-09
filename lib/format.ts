const NF: Record<number, Intl.NumberFormat> = {}
export const nf = (d: number): Intl.NumberFormat => NF[d] ?? (NF[d] = new Intl.NumberFormat('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }))

export const usd = (v: number): string => {
  if (!isFinite(v)) return '–'
  const a = Math.abs(v), s = v < 0 ? '−' : ''
  if (a >= 1e6) return s + 'US$ ' + nf(2).format(a / 1e6) + ' M'
  if (a >= 1e3) return s + 'US$ ' + nf(a >= 1e5 ? 0 : 1).format(a / 1e3) + ' k'
  return s + 'US$ ' + nf(0).format(a)
}
export const num = (v: number): string => isFinite(v) ? nf(0).format(v) : '–'
export const pct = (v: number, d = 1): string => isFinite(v) ? nf(d).format(v * 100) + '%' : '–'
export const sg = (v: number, d = 1): string => isFinite(v) ? (v >= 0 ? '+' : '−') + nf(d).format(Math.abs(v * 100)) + '%' : 's/d'
export const spp = (v: number): string => isFinite(v) ? (v >= 0 ? '+' : '−') + nf(1).format(Math.abs(v * 100)) + ' pp' : '–'
export const ax = (v: number): string => { const a = Math.abs(v); return a >= 1e6 ? nf(1).format(v / 1e6) + 'M' : a >= 1e3 ? nf(0).format(v / 1e3) + 'k' : nf(0).format(v) }
export const axp = (v: number): string => nf(0).format(v * 100) + '%'
export const tc = (v: number, inv = false): string => !isFinite(v) ? '' : (inv ? v <= 0 : v >= 0) ? 't-up' : 't-dn'

export const chip = (v: number, inv = false, pp = false): string => {
  if (!isFinite(v)) return '<span class="d nt">nuevo</span>'
  const good = inv ? v <= 0 : v >= 0
  const neutral = Math.abs(v) < 0.0005
  const cls = neutral ? 'nt' : good ? 'up' : 'dn'
  const arrow = neutral ? '' : good ? '↑' : '↓'
  const val = pp ? spp(v) : nf(1).format(Math.abs(v * 100)) + '%'
  return `<span class="d ${cls}">${arrow}${arrow ? '&thinsp;' : ''}${val}</span>`
}

export const dchip = (v: number, inv = false, unit = 'días'): string =>
  `<span class="d ${Math.abs(v) < .5 ? 'nt' : (inv ? v <= 0 : v >= 0) ? 'up' : 'dn'}">${v >= 0 ? '+' : '−'}${num(Math.abs(v))} ${unit}</span>`

export const spark = (a: number[], col: string): string => {
  const v = [...a].filter(isFinite)
  if (v.length < 2) return ''
  const mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1, w = 100, h = 30
  const d = 'M' + v.map((x, i) => (i / (v.length - 1) * w).toFixed(1) + ' ' + (h - 3 - (x - mn) / r * (h - 6)).toFixed(1)).join('L')
  return `<svg class="spk" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L${w} ${h}L0 ${h}Z" fill="${col}" opacity=".13"/><path d="${d}" fill="none" stroke="${col}" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`
}

export const esc = (s: string): string =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c))

export const mlab = (months: { lab: string }[], NM: number, m: number): string => {
  const y = 2024 + Math.floor(m / 12)
  if (m < NM) return months[m].lab
  return ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'][m % 12] + ' ' + String(y).slice(2)
}
