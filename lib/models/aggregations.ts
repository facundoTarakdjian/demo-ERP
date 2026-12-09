import type { Dataset } from '../data/types'
import type { Filters } from './types'
import { getPeriod, BADJ } from './period'

export interface MonthlyTotals {
  N: Float64Array; G: Float64Array; K: Float64Array
  Q: Float64Array; B: Float64Array; A: Float64Array
}

export interface GroupResult {
  k: number; n: number; g: number; c: number; q: number
  pn: number; pg: number; pc: number; pq: number; b: number
  mg: number; pmg: number; ds: number; pds: number; vr: number; at: number
  cs: Set<number> | null; pcs: Set<number> | null
  cm: Set<number> | null; pcm: Set<number> | null
}

export interface RowIndexes {
  RZ: Uint8Array; RC: Uint8Array; RV: Uint8Array
  RB: Uint8Array; RL: Uint8Array; RF: Uint8Array
}

export function buildRowIndexes(ds: Dataset): RowIndexes {
  const { CL, P, facts: F } = ds
  const RZ = new Uint8Array(F.len)
  const RC = new Uint8Array(F.len)
  const RV = new Uint8Array(F.len)
  const RB = new Uint8Array(F.len)
  const RL = new Uint8Array(F.len)
  const RF = new Uint8Array(F.len)
  for (let i = 0; i < F.len; i++) {
    const c = CL[F.C[i]], p = P[F.P[i]]
    RZ[i] = c.z; RC[i] = c.ch; RV[i] = c.v; RB[i] = c.b; RL[i] = p.l; RF[i] = p.f
  }
  return { RZ, RC, RV, RB, RL, RF }
}

export function getFilteredIndex(
  ds: Dataset, filters: Filters,
  RZ: Uint8Array, RC: Uint8Array,
  RV?: Uint8Array, RL?: Uint8Array
): number[] {
  const idx: number[] = []
  for (let i = 0; i < ds.facts.len; i++) {
    if (
      (filters.z < 0 || RZ[i] === filters.z) &&
      (filters.ch < 0 || RC[i] === filters.ch) &&
      (!RV || filters.vend < 0 || RV[i] === filters.vend) &&
      (!RL || filters.line < 0 || RL[i] === filters.line)
    ) {
      idx.push(i)
    }
  }
  return idx
}

export function computeMonthly(ds: Dataset, idx: number[], RZ: Uint8Array): MonthlyTotals {
  const { facts: F, NM, ZT } = ds
  const o: MonthlyTotals = {
    N: new Float64Array(NM), G: new Float64Array(NM), K: new Float64Array(NM),
    Q: new Float64Array(NM), B: new Float64Array(NM + 1), A: new Float64Array(NM)
  }
  const seen = new Set<number>()
  for (const i of idx) {
    const m = F.M[i]
    o.N[m] += F.N[i]; o.G[m] += F.G[i]; o.K[m] += F.K[i]; o.Q[m] += F.Q[i]
    if (m + 12 <= NM) o.B[m + 12] += F.N[i] * (1 + ZT[RZ[i]] + BADJ(m + 12))
    const k = m * 1000 + F.C[i]
    if (!seen.has(k)) { seen.add(k); o.A[m]++ }
  }
  return o
}

export function sum(a: ArrayLike<number>, x: number, y: number): number {
  let s = 0
  for (let m = Math.max(0, x); m <= y; m++) s += (a[m] as number) || 0
  return s
}

export function group(
  ds: Dataset,
  idx: number[],
  RZ: Uint8Array,
  kf: (i: number) => number | null,
  withClients: boolean,
  filters: Filters
): GroupResult[] {
  const p = getPeriod(filters)
  const { facts: F, ZT } = ds
  const mp = new Map<number, GroupResult>()
  for (const i of idx) {
    const m = F.M[i]
    const cur = m >= p.a && m <= p.b
    if (!cur && !(m >= p.pa && m <= p.pb)) continue
    const k = kf(i); if (k == null) continue
    let o = mp.get(k)
    if (!o) {
      o = {
        k, n: 0, g: 0, c: 0, q: 0, pn: 0, pg: 0, pc: 0, pq: 0, b: 0,
        mg: 0, pmg: 0, ds: 0, pds: 0, vr: NaN, at: NaN,
        cs: withClients ? new Set() : null, pcs: withClients ? new Set() : null,
        cm: withClients ? new Set() : null, pcm: withClients ? new Set() : null
      }
      mp.set(k, o)
    }
    if (cur) {
      o.n += F.N[i]; o.g += F.G[i]; o.c += F.K[i]; o.q += F.Q[i]
      if (withClients) { o.cs!.add(F.C[i]); o.cm!.add(F.C[i] * 64 + m) }
    } else {
      const rzVal = RZ[i]
      o.pn += F.N[i]; o.pg += F.G[i]; o.pc += F.K[i]; o.pq += F.Q[i]
      o.b += F.N[i] * (1 + ZT[rzVal] + BADJ(m + 12))
      if (withClients) { o.pcs!.add(F.C[i]); o.pcm!.add(F.C[i] * 64 + m) }
    }
  }
  for (const o of mp.values()) {
    o.mg = o.n ? (o.n - o.c) / o.n : 0
    o.pmg = o.pn ? (o.pn - o.pc) / o.pn : 0
    o.ds = o.g ? (o.g - o.n) / o.g : 0
    o.pds = o.pg ? (o.pg - o.pn) / o.pg : 0
    o.vr = o.pn ? o.n / o.pn - 1 : NaN
    o.at = o.b ? o.n / o.b : NaN
  }
  return [...mp.values()]
}

export function byMonth(ds: Dataset, idx: number[], kf: (i: number) => number | null, nk: number): Float64Array[] {
  const A: Float64Array[] = [...Array(nk)].map(() => new Float64Array(ds.NM))
  for (const i of idx) {
    const k = kf(i)
    if (k != null) A[k][ds.facts.M[i]] += ds.facts.N[i]
  }
  return A
}
