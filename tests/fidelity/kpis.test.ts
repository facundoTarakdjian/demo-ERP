import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { createContext, runInContext } from 'vm'

import { generateDataset } from '../../lib/data/generate'
import { buildRowIndexes, getFilteredIndex, computeMonthly, sum } from '../../lib/models/aggregations'
import { computePURF, computeUC, computeFinancials } from '../../lib/models/finance'
import { computeStock } from '../../lib/models/stock'
import { computeCliModel, computeFamSpend, computeCross } from '../../lib/models/clients'
import type { Filters } from '../../lib/models/types'

const SRC_DIR = 'C:/Users/facut/OneDrive/Cognis/Otros/Demo - Cognis 2026/cognis-demo'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function loadOriginal(): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ctx: any = { Math, console, Uint8Array, Uint16Array, Float32Array, Float64Array, Int16Array, Set, Map }
  ctx.window = ctx
  ctx.localStorage = { getItem: () => null }
  ctx.document = {
    querySelector: () => null,
    documentElement: { dataset: {} }
  }
  ctx.matchMedia = () => ({ matches: false })
  createContext(ctx)

  const dataJs = readFileSync(join(SRC_DIR, 'data.js'), 'utf8')
  const coreJs = readFileSync(join(SRC_DIR, 'core.js'), 'utf8')
  runInContext(dataJs, ctx)
  runInContext(coreJs, ctx)

  // Run rebuild with default state (y=2026, z=-1, ch=-1)
  ctx.C.rebuild()
  return ctx.C
}

const FILTERS: Filters = { y: 2026, z: -1, ch: -1, vend: -1, line: -1, dateTo: 34 }
const A = 24 // ene 2026
const B = 34 // nov 2026

describe('Fidelity: TS models match original JS', () => {
  // Load original once
  const orig = loadOriginal()

  // Build TS dataset once
  const ds = generateDataset()
  const { RZ, RC, RF } = buildRowIndexes(ds)
  const idx = getFilteredIndex(ds, FILTERS, RZ, RC)
  const MT = computeMonthly(ds, idx, RZ)
  const PURF = computePURF(ds, RF)
  const UC = computeUC(ds)
  // Note: computeFinancials mutates CL.ar — must run before cliModel
  const FIN = computeFinancials(ds, RF, PURF)
  const STK = computeStock(ds, UC)

  // Client model (after FIN, since FIN adjusts ar)
  const cliRows = computeCliModel(ds, FILTERS)
  const famSpend = computeFamSpend(ds, idx, RF, FILTERS)
  const cross = computeCross(ds, famSpend)

  it('Total ventas netas 2026 (ene-nov) match within 0.01', () => {
    const tsVal = sum(MT.N, A, B)
    const origVal = orig.sum(orig.MT.N, A, B)
    console.log(`TS ventas netas 2026: ${tsVal.toFixed(2)}`)
    console.log(`JS ventas netas 2026: ${origVal.toFixed(2)}`)
    expect(Math.abs(tsVal - origVal)).toBeLessThan(0.01)
  })

  it('Margen bruto 2026 matches within 0.0001', () => {
    const tsN = sum(MT.N, A, B), tsK = sum(MT.K, A, B)
    const origN = orig.sum(orig.MT.N, A, B), origK = orig.sum(orig.MT.K, A, B)
    const tsMg = (tsN - tsK) / tsN
    const origMg = (origN - origK) / origN
    console.log(`TS margen bruto 2026: ${tsMg.toFixed(6)}`)
    console.log(`JS margen bruto 2026: ${origMg.toFixed(6)}`)
    expect(Math.abs(tsMg - origMg)).toBeLessThan(0.0001)
  })

  it('EBITDA 2026 (sum ene-nov) matches within 0.01', () => {
    const tsVal = FIN.ebitda.slice(A, B + 1).reduce((a, b) => a + b, 0)
    const origVal = orig.FIN.ebitda.slice(A, B + 1).reduce((a: number, b: number) => a + b, 0)
    console.log(`TS EBITDA 2026: ${tsVal.toFixed(2)}`)
    console.log(`JS EBITDA 2026: ${origVal.toFixed(2)}`)
    expect(Math.abs(tsVal - origVal)).toBeLessThan(0.01)
  })

  it('Caja al 30/11/2026 (cash[34]) matches within 0.01', () => {
    const tsVal = FIN.cash[34]
    const origVal = orig.FIN.cash[34]
    console.log(`TS cash[34]: ${tsVal.toFixed(2)}`)
    console.log(`JS cash[34]: ${origVal.toFixed(2)}`)
    expect(Math.abs(tsVal - origVal)).toBeLessThan(0.01)
  })

  it('NOF al cierre (nof[34]) matches within 0.01', () => {
    const tsVal = FIN.nof[34]
    const origVal = orig.FIN.nof[34]
    console.log(`TS nof[34]: ${tsVal.toFixed(2)}`)
    console.log(`JS nof[34]: ${origVal.toFixed(2)}`)
    expect(Math.abs(tsVal - origVal)).toBeLessThan(0.01)
  })

  it('DSO al cierre (dso[34]) matches within 0.0001', () => {
    const tsVal = FIN.dso[34]
    const origVal = orig.FIN.dso[34]
    console.log(`TS dso[34]: ${tsVal.toFixed(6)}`)
    console.log(`JS dso[34]: ${origVal.toFixed(6)}`)
    expect(Math.abs(tsVal - origVal)).toBeLessThan(0.0001)
  })

  it('facts.len (total rows) matches exactly', () => {
    console.log(`TS facts.len: ${ds.facts.len}`)
    console.log(`JS facts.len: ${orig.F.len}`)
    expect(ds.facts.len).toBe(orig.F.len)
  })

  it('Total N sum across all months matches within 0.01', () => {
    const tsVal = sum(MT.N, 0, 34)
    const origVal = orig.sum(orig.MT.N, 0, 34)
    expect(Math.abs(tsVal - origVal)).toBeLessThan(0.01)
  })

  it('SKUs en quiebre (st=0) count matches', () => {
    const tsCount = STK.filter(s => s.st === 0).length
    const origCount = orig.STK.filter((s: { st: number }) => s.st === 0).length
    console.log(`TS quiebre count: ${tsCount}`)
    console.log(`JS quiebre count: ${origCount}`)
    expect(tsCount).toBe(origCount)
  })

  it('SKUs en sobrestock (st=3) count matches', () => {
    const tsCount = STK.filter(s => s.st === 3).length
    const origCount = orig.STK.filter((s: { st: number }) => s.st === 3).length
    console.log(`TS sobrestock count: ${tsCount}`)
    console.log(`JS sobrestock count: ${origCount}`)
    expect(tsCount).toBe(origCount)
  })

  it('Cantidad de oportunidades de venta cruzada matches', () => {
    const tsCount = cross.opps.length
    const origCross = orig.cross()
    const origCount = origCross.opps.length
    console.log(`TS cross opps: ${tsCount}`)
    console.log(`JS cross opps: ${origCount}`)
    expect(tsCount).toBe(origCount)
  })

  it('Cantidad de alertas criticas matches', () => {
    const tsCount = cliRows.reduce((s, o) => s + o.alerts.filter(a => a.sev === 2).length, 0)
    const origCli = orig.cliModel()
    const origCount = origCli.reduce((s: number, o: { alerts: { sev: number }[] }) => s + o.alerts.filter((a: { sev: number }) => a.sev === 2).length, 0)
    console.log(`TS alertas criticas: ${tsCount}`)
    console.log(`JS alertas criticas: ${origCount}`)
    expect(tsCount).toBe(origCount)
  })

  it('Number of clients in model matches', () => {
    const origCli = orig.cliModel()
    console.log(`TS cli rows: ${cliRows.length}`)
    console.log(`JS cli rows: ${origCli.length}`)
    expect(cliRows.length).toBe(origCli.length)
  })

  it('facts first 5 N values match within 0.01', () => {
    for (let i = 0; i < 5; i++) {
      expect(Math.abs(ds.facts.N[i] - orig.F.N[i])).toBeLessThan(0.01)
    }
  })

  it('CL first 5 clients size matches within 0.0001', () => {
    for (let i = 0; i < 5; i++) {
      expect(Math.abs(ds.CL[i].size - orig.CL[i].size)).toBeLessThan(0.0001)
    }
  })
})
