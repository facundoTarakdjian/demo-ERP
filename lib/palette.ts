export const PL = {
  bg: '#F7F6F3', panel: '#FFFFFF', soft: '#F1EFEA', line: '#E6E3DD', grid: '#EFECE7',
  ink: '#17191C', mut: '#6B6D72',
  petrol: '#2F6178', terra: '#C26E55', sage: '#7FB496', mist: '#A7BFCD',
  wine: '#A2435C', sand: '#D4B27B', graph: '#7C7D82',
  up: '#2B8A60', dn: '#B23F5A', teal: '#5FA79A',
}
export const PD = {
  bg: '#111315', panel: '#191C1F', soft: '#202428', line: '#2B3035', grid: '#24282C',
  ink: '#ECEAE6', mut: '#9EA1A6',
  petrol: '#76A8C2', terra: '#E3937A', sage: '#9ED2B3', mist: '#B9D0DE',
  wine: '#D9788F', sand: '#E6C890', graph: '#9A9CA1',
  up: '#5CC495', dn: '#E57D94', teal: '#7FC4B7',
}
export type Palette = typeof PL

export function getT(): Palette {
  if (typeof document === 'undefined') return PL
  const t = document.documentElement.dataset.theme
  if (t === 'dark') return PD
  if (t === 'light') return PL
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? PD : PL
}

export const LC = (T: Palette): string[] => [T.petrol, T.terra, T.sage, T.sand, T.wine, T.mist, T.graph]

const hx = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))

export function lerpC(stops: string[], t: number): string {
  t = Math.max(0, Math.min(1, t))
  const s = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(s)), f = s - i
  const a = hx(stops[i]), b = hx(stops[i + 1])
  return '#' + a.map((v, k) => Math.round(v + (b[k]! - v) * f).toString(16).padStart(2, '0')).join('')
}

export function heat(T: Palette, t: number): string {
  const isDark = T === PD
  return lerpC(isDark ? ['#4A2530', '#191C1F', '#1E3B30'] : ['#F2D3DB', '#FFFFFF', '#D6EDE0'], t)
}
