import type { Dataset, Client } from '../data/types'
import type { Filters } from './types'
import { getPeriod, TODAY } from './period'
import type { MonthlyTotals } from './aggregations'

function dayDiff(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 864e5)
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d); x.setDate(x.getDate() + Math.round(n)); return x
}

export interface ClientRow {
  c: Client
  fp: number; lp: number; last: Date; days: number; compras: number
  freq: number | null; l3: number; p3: number; m12: number; f12: number
  avg: number; avgM: number; mAll: number
  ciclo: string; est: string; lostDays: number | null; tipoPerdido: string | null
  next: Date | null; bal: number; seg: string
  alerts: Alert[]
  sev: number
}

export interface Alert {
  t: string; msg: string; sev: number; imp: number
}

function usdApprox(v: number): string {
  if (!isFinite(v)) return '–'
  const a = Math.abs(v), s = v < 0 ? '−' : ''
  if (a >= 1e6) return s + 'US$ ' + (a / 1e6).toFixed(2) + ' M'
  if (a >= 1e3) return s + 'US$ ' + (a >= 1e5 ? Math.round(a / 1e3) : (a / 1e3).toFixed(1)) + ' k'
  return s + 'US$ ' + Math.round(a)
}

function sgApprox(v: number, d = 1): string {
  return isFinite(v) ? (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(d) + '%' : 's/d'
}

export function computeCliModel(ds: Dataset, filters: Filters): ClientRow[] {
  const { CL, months, NM } = ds
  const p = getPeriod(filters)
  const b = p.b
  const END = p.end
  const out: ClientRow[] = []

  for (const c of CL) {
    if ((filters.z >= 0 && c.z !== filters.z) || (filters.ch >= 0 && c.ch !== filters.ch) ||
        (filters.vend >= 0 && c.v !== filters.vend)) continue
    const row = c.id * NM
    const dates: Date[] = []
    for (let m = 0; m <= b; m++) if (ds.cm[row + m] > 0) dates.push(new Date(months[m].y, months[m].m, ds.cday[row + m] || 15))
    if (!dates.length) continue

    let fp = -1, lp = -1
    for (let m = 0; m <= b; m++) if (ds.cm[row + m] > 0) { if (fp < 0) fp = m; lp = m }
    const last = dates[dates.length - 1], days = dayDiff(last, END), compras = dates.length
    const gaps: number[] = []
    for (let k = 1; k < dates.length; k++) gaps.push(dayDiff(dates[k - 1], dates[k]))
    gaps.sort((a, b2) => a - b2)
    const freq: number | null = gaps.length ? Math.max(20, gaps[Math.floor(gaps.length / 2)]) : null

    let l3 = 0, pp3 = 0, m12 = 0, f12 = 0, mAll = 0
    for (let m = b - 2; m <= b; m++) l3 += ds.cm[row + m]
    for (let m = b - 14; m <= b - 12; m++) pp3 += ds.cm[row + m] || 0
    for (let m = b - 11; m <= b; m++) { m12 += ds.cm[row + m]; if (ds.cm[row + m] > 0) f12++ }
    for (let m = 0; m <= b; m++) mAll += ds.cm[row + m]

    const avg = mAll / compras, avgM = mAll / (lp - fp + 1)
    const lostTh = freq ? Math.max(freq * 3, 120) : 180
    const since = dayDiff(dates[0], END)

    let ciclo: string
    if (compras === 1) ciclo = days <= 90 ? 'Nuevo' : days <= 180 ? 'Pendiente 2do pedido' : 'Perdido'
    else if (days > lostTh) ciclo = 'Perdido'
    else if (since <= 150) ciclo = 'Nuevo'
    else ciclo = compras <= 4 ? 'Por fidelizar' : 'Recurrente'

    let est: string
    if (ciclo === 'Perdido') est = 'Perdido'
    else if (ciclo === 'Nuevo' || ciclo === 'Pendiente 2do pedido') est = 'Nuevo'
    else if ((freq && days > freq * 1.6) || (pp3 > 0 && l3 < .7 * pp3)) est = 'En riesgo'
    else est = 'Activo'

    const lostDays = ciclo === 'Perdido' ? days - lostTh : null
    const tipoPerdido = ciclo !== 'Perdido' ? null : (lostDays! <= 90 ? 'Perdido reciente' : lostDays! <= 180 ? 'Perdido consolidado' : 'Perdido definitivo')

    out.push({
      c, fp, lp, last, days, compras, freq, l3, p3: pp3, m12, f12,
      avg, avgM, mAll, ciclo, est, lostDays, tipoPerdido,
      next: freq ? addDays(last, freq) : null,
      bal: c.ar.reduce((a, x) => a + x, 0),
      seg: '', alerts: [], sev: 0
    })
  }

  // segmento A-D
  const val = (o: ClientRow): number => o.m12 || o.mAll / 6
  const sorted = [...out].sort((a, b2) => val(b2) - val(a))
  const tot = sorted.reduce((s, o) => s + val(o), 0)
  let acc = 0
  sorted.forEach(o => {
    const sh = acc / tot
    o.seg = sh < .5 ? 'A' : sh < .8 ? 'B' : sh < .95 ? 'C' : 'D'
    acc += val(o)
  })

  // alertas
  out.forEach(o => {
    const A: Alert[] = []
    const add = (t: string, msg: string, crit: boolean, imp: number): void => { A.push({ t, msg, sev: crit ? 2 : 1, imp }) }
    if (o.ciclo === 'Nuevo' && o.compras === 1 && o.days >= 60) add('Nuevo sin recompra', `Activar antes de que sea tarde: ${o.days} días sin segunda compra`, true, o.avg)
    else if (o.ciclo === 'Nuevo' && o.compras === 1 && o.days > 30) add('Nuevo sin recompra', `Cliente nuevo: ${o.days} días desde la primera compra, acompañar la recompra`, false, o.avg)
    if (o.ciclo === 'Pendiente 2do pedido') add('Sin segundo pedido', `Una sola compra hace ${o.days} días. Contactar antes de los 180 días`, true, o.avg)
    if ((o.ciclo === 'Por fidelizar' || o.ciclo === 'Recurrente') && o.freq && o.days > o.freq * 2) add('Por perderse', `Lleva ${o.days} días sin comprar, más del doble de su frecuencia (${o.freq} días)`, (o.seg === 'A' || o.seg === 'B'), o.avg * 2)
    else if (o.ciclo === 'Recurrente' && o.freq && o.days > o.freq * 1.15) add('Reorden demorado', `Reorden demorado ${o.days - o.freq} días respecto de su frecuencia`, false, o.avg)
    if (o.ciclo !== 'Perdido' && o.p3 > 0 && o.l3 < .7 * o.p3) add('Tendencia a la baja', `Compras del trimestre ${sgApprox(o.l3 / o.p3 - 1, 0)} contra un año atrás`, (o.seg === 'A' || o.seg === 'B') && o.p3 - o.l3 > 40000, o.p3 - o.l3)
    if (o.ciclo === 'Perdido' && o.lostDays !== null && o.lostDays <= 60) add('Reactivación urgente', `Perdido hace ${o.lostDays} días: la ventana todavía está abierta`, (o.seg === 'A' || o.seg === 'B'), o.avg * 3)
    if (o.c.ar[4] > 400) add('Deuda +90 días', `${usdApprox(o.c.ar[4])} vencidos hace más de 90 días`, o.c.ar[4] > 30000, o.c.ar[4])
    if (o.bal > o.c.limit && o.ciclo !== 'Perdido') add('Excede límite de crédito', `Saldo ${usdApprox(o.bal)} con límite de ${usdApprox(o.c.limit)}`, o.bal > o.c.limit * 1.7, o.bal - o.c.limit)
    o.alerts = A; o.sev = A.reduce((s, a) => Math.max(s, a.sev), 0)
  })

  return out
}

export interface CrossResult {
  pc: number[][]
  cnt: number[]
  has: number[][]
  ids: number[]
  opps: { c: number; f: number; sc: number; pot: number; via: number }[]
  typ: number[][]
}

export function computeFamSpend(ds: Dataset, idx: number[], RF: Uint8Array, filters: Filters): Map<number, Float64Array> {
  const { facts: F, FAM } = ds
  const b = getPeriod(filters).b
  const mp = new Map<number, Float64Array>()
  for (const i of idx) {
    const m = F.M[i]
    if (m < b - 11 || m > b) continue
    const cl = F.C[i]
    if (!mp.has(cl)) mp.set(cl, new Float64Array(FAM.length))
    mp.get(cl)![RF[i]] += F.N[i]
  }
  return mp
}

export function computeCross(ds: Dataset, famSpend: Map<number, Float64Array>): CrossResult {
  const { FAM, CH, CL } = ds
  const nf2 = FAM.length
  const ids = [...famSpend.keys()]
  const has = ids.map(c => Array.from(famSpend.get(c)!).map(v => v > 0 ? 1 : 0))
  const cnt = new Array<number>(nf2).fill(0)
  const co: number[][] = [...Array(nf2)].map(() => new Array(nf2).fill(0))
  has.forEach(h => {
    for (let a = 0; a < nf2; a++) if (h[a]) { cnt[a]++; for (let b2 = 0; b2 < nf2; b2++) if (h[b2]) co[a][b2]++ }
  })
  const pc = co.map((r, a) => r.map(v => cnt[a] ? v / cnt[a] : 0))
  const typ = CH.map((_, ch) => FAM.map((_, f) => {
    const v = ids.filter(c => CL[c].ch === ch && (famSpend.get(c)![f] ?? 0) > 0).map(c => famSpend.get(c)![f]).sort((x, y) => x - y)
    return v.length ? v[Math.floor(v.length / 2)] : 0
  }))
  const opps: CrossResult['opps'] = []
  ids.forEach((c, k) => {
    const h = has[k]
    const bought = h.reduce<number[]>((s, x, f) => x ? [...s, f] : s, [])
    if (!bought.length) return
    for (let f = 0; f < nf2; f++) {
      if (h[f]) continue
      const sc = bought.reduce((s, a) => s + pc[a][f], 0) / bought.length
      if (sc < .62) continue
      const pot = typ[CL[c].ch][f] * .4
      if (pot < 900) continue
      const via = bought.reduce((bst, a) => pc[a][f] > pc[bst][f] ? a : bst, bought[0])
      opps.push({ c, f, sc, pot, via })
    }
  })
  opps.sort((a, b2) => b2.pot * b2.sc - a.pot * a.sc)
  return { pc, cnt, has, ids, opps, typ }
}
