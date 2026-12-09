export interface ForecastPoint {
  m: number; v: number; lo: number; hi: number
}

export function forecast(N: ArrayLike<number>, upto: number, h: number): ForecastPoint[] {
  const idx = new Array<number>(12).fill(0), cntm = new Array<number>(12).fill(0)
  for (let m = Math.max(0, upto - 23); m <= upto; m++) {
    const yr: number[] = []
    const y0 = Math.floor(m / 12) * 12
    let s = 0, n = 0
    for (let k = y0; k < y0 + 12 && k <= upto; k++) { s += N[k]; n++ }
    if (n >= 6) { idx[m % 12] += N[m] / (s / n); cntm[m % 12]++ }
  }
  for (let k = 0; k < 12; k++) idx[k] = cntm[k] ? idx[k] / cntm[k] : 1

  const xs: number[] = [], ys: number[] = []
  for (let m = Math.max(0, upto - 17); m <= upto; m++) { xs.push(m); ys.push(N[m] / idx[m % 12]) }
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = ys.reduce((a, b) => a + b, 0) / ys.length
  const sl = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0)

  let g6 = 0, b6 = 0
  for (let m = upto - 5; m <= upto; m++) { g6 += N[m]; b6 += N[m - 12] != null ? N[m - 12] : N[m] }
  const yoy = g6 / b6

  const res = xs.map((x, i) => ys[i] - (my + sl * (x - mx)))
  const sd = Math.sqrt(res.reduce((s, r) => s + r * r, 0) / res.length)

  const out: ForecastPoint[] = []
  for (let k = 1; k <= h; k++) {
    const m = upto + k
    const t1 = (my + sl * (m - mx)) * idx[m % 12]
    const base = N[m - 12] != null && m - 12 <= upto ? N[m - 12] : N[m - 24]
    const t2 = base * yoy
    const v = .55 * t1 + .45 * t2
    const band = 1.28 * sd * idx[m % 12] * Math.sqrt(1 + k * .15)
    out.push({ m, v, lo: v - band, hi: v + band })
  }
  return out
}
