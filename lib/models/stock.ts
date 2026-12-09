import type { Dataset, Product } from '../data/types'
import { TODAY } from './period'

export interface StockSKU {
  i: number
  p: Product
  units: number
  val: number
  daily: number
  cover: number
  lead: number
  rop: number
  st: number
  rs: string
  tr: { units: number; eta: number } | null
  qDate: Date | null
  limit: number
  limDate: Date | null
  sug: number
  last: number
  m3: number
  k12: number
  br: number[]
  sbr: number[]
  cv: number
  u12: Float64Array
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d); x.setDate(x.getDate() + Math.round(n)); return x
}

export function computeStock(ds: Dataset, UC: Float64Array): StockSKU[] {
  const { facts: F, P, FAM, SUP, ST, NM } = ds
  const avgU = new Float64Array(P.length)
  const m3 = new Float64Array(P.length)
  const last = new Int16Array(P.length).fill(-1)
  const k12 = new Float64Array(P.length)
  const u12: Float64Array[] = P.map(() => new Float64Array(12))

  for (let i = 0; i < F.len; i++) {
    const p = F.P[i], m = F.M[i]
    if (m >= 32) { avgU[p] += F.Q[i] / 3; m3[p] += F.N[i] / 3 }
    if (m >= 23) { k12[p] += F.K[i]; u12[p][m - 23] += F.Q[i] }
    if (m > last[p]) last[p] = m
  }

  const T0 = TODAY

  return P.map((p, i) => {
    const units = ST[i].units, val = units * UC[i], daily = avgU[i] / 30, cover = daily > 0 ? units / daily : Infinity
    const lead = SUP[FAM[p.f].sup].lead, seg = 7, rop = Math.round(daily * (lead + seg))
    let st: number
    if (avgU[i] < 1 || last[i] < 32) st = 4
    else if (units <= 0 || cover < 3) st = 0
    else if (cover < 15) st = 1
    else if (cover <= 70) st = 2
    else st = 3

    const tr = ST[i].tr && st <= 2
      ? { units: Math.round(daily * 45 * ST[i].tr!.f), eta: st <= 1 ? Math.max(2, Math.round(ST[i].tr!.eta / 38 * Math.max(cover, 3) * 1.7)) : ST[i].tr!.eta }
      : null

    const qDate = isFinite(cover) ? addDays(T0, cover) : null
    const limit = isFinite(cover) ? cover - lead - seg : Infinity

    let rs: string
    if (st === 4) rs = 'Sin movimiento'
    else if (tr && tr.eta <= cover) rs = 'Cubierto por tránsito'
    else if (cover < lead) rs = 'Quiebre inevitable'
    else if (limit <= 0) rs = 'Pedir ya'
    else if (limit <= 14) rs = 'Pedir esta quincena'
    else if (st === 3) rs = 'Sobrestock'
    else rs = 'OK'

    const sug = (rs === 'Pedir ya' || rs === 'Pedir esta quincena' || rs === 'Quiebre inevitable')
      ? Math.max(0, Math.round(daily * (lead + 45) - units - (tr ? tr.units : 0)))
      : 0

    const mu = u12[i].reduce((a, b) => a + b, 0) / 12
    const sd = Math.sqrt(u12[i].reduce((a, b) => a + (b - mu) ** 2, 0) / 12)
    const cv = mu ? sd / mu : 9

    return {
      i, p, units, val, daily, cover, lead, rop, st, rs, tr,
      qDate, limit, limDate: isFinite(limit) ? addDays(T0, limit) : null,
      sug, last: last[i], m3: m3[i], k12: k12[i],
      br: ST[i].br, sbr: ST[i].sbr, cv, u12: u12[i]
    }
  })
}
