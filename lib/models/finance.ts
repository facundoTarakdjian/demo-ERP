import type { Dataset } from '../data/types'
import { BADJ } from './period'

export interface FinancialModel {
  N: Float64Array; G: Float64Array; K: Float64Array; B: Float64Array
  com: number[]; log: number[]; sue: number[]; otr: number[]; dep: number[]; int: number[]
  ebitda: number[]; ebt: number[]; tax: number[]; net: number[]; pur: number[]
  cob: number[]; pag: number[]; opx: number[]; imp: number[]; fco: number[]
  capex: number[]; fin: number[]; cash: number[]; ar: number[]; inv: number[]; ap: number[]
  dso: number[]; dio: number[]; dpo: number[]; ccc: number[]; nof: number[]
}

export function computePURF(ds: Dataset, RF: Uint8Array): Float64Array[] {
  const { facts: F, FAM, NM } = ds
  const COSTF: Float64Array[] = FAM.map(() => new Float64Array(NM))
  for (let i = 0; i < F.len; i++) COSTF[RF[i]][F.M[i]] += F.K[i]
  return FAM.map((f, fi) => {
    const a = new Float64Array(NM)
    for (let m = 0; m < NM; m++) a[m] = (m < NM - 1 ? COSTF[fi][m + 1] : COSTF[fi][m] * 1.03) * (1 + .015 * Math.sin(m * 1.7 + fi))
    return a
  })
}

export function computeUC(ds: Dataset): Float64Array {
  const { P, CI } = ds
  return Float64Array.from(P.map(p => p.cost * CI[p.l][34]))
}

export function computeFinancials(ds: Dataset, RF: Uint8Array, PURF: Float64Array[]): FinancialModel {
  const { facts: F, NM, CL, ZT, ST } = ds

  const UC = computeUC(ds)
  const STOCKVAL = ST.reduce((s, x, i) => s + x.units * UC[i], 0)

  const N = new Float64Array(NM), G = new Float64Array(NM), K = new Float64Array(NM), B = new Float64Array(NM + 1)
  for (let i = 0; i < F.len; i++) {
    const m = F.M[i]
    N[m] += F.N[i]; G[m] += F.G[i]; K[m] += F.K[i]
    if (m + 12 <= NM) B[m + 12] += F.N[i] * (1 + ZT[CL[F.C[i]].z] + BADJ(m + 12))
  }

  // Helper: get element at index m, clamped to 0
  const gN = (m: number): number => N[Math.max(0, m)] ?? 0
  const gK = (m: number): number => K[Math.max(0, m)] ?? 0
  const gArr = (a: number[], m: number): number => a[Math.max(0, m)] ?? 0

  const z = (): number[] => new Array(NM).fill(0)
  const com = z(), log = z(), sue = z(), otr = z(), dep = z(), int = z(), ebitda = z(), ebt = z(), tax = z(), net = z(), pur = z()
  for (let m = 0; m < NM; m++) {
    com[m] = .032 * N[m] + 15000
    log[m] = .038 * N[m] * (1 + .0018 * m)
    sue[m] = 158000 * Math.pow(1.006, m)
    otr[m] = 64000 + 7000 * Math.sin(m * 1.3) + (m % 12 === 11 ? 20000 : 0)
    dep[m] = 36000 + 700 * m
    int[m] = 26000 + (m >= 29 ? 9500 : 0) - 3000 * Math.cos(m)
    ebitda[m] = N[m] - K[m] - com[m] - log[m] - sue[m] - otr[m]
    ebt[m] = ebitda[m] - dep[m] - int[m]
    tax[m] = Math.max(0, ebt[m]) * .3
    net[m] = ebt[m] - tax[m]
    pur[m] = PURF.reduce((s, a) => s + a[m], 0)
  }

  const cob = z(), pag = z(), opx = z(), imp = z(), fco = z(), capex = z(), fin = z(), cash = z(), ar = z(), inv = z(), ap = z()
  const CAP: Record<number, number> = { 7: -180000, 19: -260000, 30: -420000, 33: -90000 }
  const FX: Record<number, number> = { 4: -800000, 16: -1000000, 28: -1100000, 29: 600000 }
  let c = 1350000, iv = 0
  for (let m = 0; m < NM; m++) {
    cob[m] = .22 * N[m] + .58 * gN(m - 1) + .18 * gN(m - 2)
    pag[m] = .35 * gArr(pur, m - 1) + .65 * gArr(pur, m - 2)
    opx[m] = com[m] + log[m] + sue[m] + otr[m]
    imp[m] = m % 3 === 2 ? tax[m] + tax[m - 1] + tax[m - 2] : 0
    fco[m] = cob[m] - pag[m] - opx[m] - imp[m] - int[m]
    capex[m] = CAP[m] || 0
    fin[m] = (FX[m] || 0) + (m >= 30 ? -35000 : 0)
    c += fco[m] + capex[m] + fin[m]
    cash[m] = c
    ar[m] = .78 * N[m] + .2 * gN(m - 1)
    iv += pur[m] - K[m]
    inv[m] = iv
    ap[m] = pur[m] + .65 * gArr(pur, m - 1)
  }
  const off = STOCKVAL - inv[NM - 1]
  for (let m = 0; m < NM; m++) inv[m] += off

  const arT = CL.reduce((s, cl) => s + cl.ar.reduce((a, b) => a + b, 0), 0)
  const fA = ar[NM - 1] / arT
  CL.forEach(cl => { cl.ar = cl.ar.map(v => v * fA) })

  const a3N = (m: number): number => (N[m] + gN(m - 1) + gN(m - 2)) / 3
  const a3K = (m: number): number => (K[m] + gK(m - 1) + gK(m - 2)) / 3
  const a3Pur = (m: number): number => (gArr(pur, m) + gArr(pur, m - 1) + gArr(pur, m - 2)) / 3

  const dso = ar.map((v, m) => v / a3N(m) * 30)
  const dio = inv.map((v, m) => v / a3K(m) * 30)
  const dpo = ap.map((v, m) => v / a3Pur(m) * 30)
  const ccc = dso.map((v, m) => v + dio[m] - dpo[m])
  const nof = ar.map((v, m) => v + inv[m] - ap[m])

  return { N, G, K, B, com, log, sue, otr, dep, int, ebitda, ebt, tax, net, pur, cob, pag, opx, imp, fco, capex, fin, cash, ar, inv, ap, dso, dio, dpo, ccc, nof }
}

// Zone → branch mapping (AMBA=0→BA, Centro=1→CBA, Litoral=2→ROS, Cuyo=3→MDZ, NOA=4→CBA, NEA=5→ROS, Patagonia=6→MDZ)
export const ZONE_TO_BRANCH = [0, 1, 2, 3, 1, 2, 3] as const

/**
 * Builds a filtered FinancialModel for scope analysis.
 * N/G/K come from filteredIdx; gastos are prorated by filteredN/totalN per month.
 * Cash/AR/NOF/etc. remain from baseFIN (consolidated).
 */
export function computeScopedFIN(
  ds: Dataset,
  filteredIdx: number[],
  baseFIN: FinancialModel
): FinancialModel {
  const { facts: F, NM, ZT, CL } = ds
  const fN = new Float64Array(NM)
  const fG = new Float64Array(NM)
  const fK = new Float64Array(NM)
  const fB = new Float64Array(NM + 1)

  for (const i of filteredIdx) {
    const m = F.M[i]
    fN[m] += F.N[i]; fG[m] += F.G[i]; fK[m] += F.K[i]
    if (m + 12 <= NM) fB[m + 12] += F.N[i] * (1 + ZT[CL[F.C[i]].z] + BADJ(m + 12))
  }

  const z = (): number[] => new Array(NM).fill(0)
  const com = z(), log = z(), sue = z(), otr = z(), dep = z(), int = z()
  const ebitda = z(), ebt = z(), tax = z(), net = z()

  for (let m = 0; m < NM; m++) {
    const ratio = baseFIN.N[m] > 0 ? fN[m] / baseFIN.N[m] : 0
    com[m] = baseFIN.com[m] * ratio
    log[m] = baseFIN.log[m] * ratio
    sue[m] = baseFIN.sue[m] * ratio
    otr[m] = baseFIN.otr[m] * ratio
    dep[m] = baseFIN.dep[m] * ratio
    int[m] = baseFIN.int[m] * ratio
    ebitda[m] = fN[m] - fK[m] - com[m] - log[m] - sue[m] - otr[m]
    ebt[m] = ebitda[m] - dep[m] - int[m]
    tax[m] = Math.max(0, ebt[m]) * .3
    net[m] = ebt[m] - tax[m]
  }

  // pur: prorate by ratio too
  const pur = baseFIN.pur.map((v, m) => v * (baseFIN.N[m] > 0 ? fN[m] / baseFIN.N[m] : 0))

  return {
    N: fN, G: fG, K: fK, B: fB,
    com, log, sue, otr, dep, int,
    ebitda, ebt, tax, net, pur,
    // Balance/cash items stay consolidated
    cob: baseFIN.cob, pag: baseFIN.pag, opx: baseFIN.opx, imp: baseFIN.imp,
    fco: baseFIN.fco, capex: baseFIN.capex, fin: baseFIN.fin, cash: baseFIN.cash,
    ar: baseFIN.ar, inv: baseFIN.inv, ap: baseFIN.ap,
    dso: baseFIN.dso, dio: baseFIN.dio, dpo: baseFIN.dpo, ccc: baseFIN.ccc, nof: baseFIN.nof,
  }
}
