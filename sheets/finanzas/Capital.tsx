'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, sum } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT } from '@/lib/palette'
import { usd, num, chip, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'finanzas')!
const SHEET = MOD.sheets.find(s => s.id === 'capital')!

export default function CapitalSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const { RZ, RC, RV, RL, RF } = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, RZ, RC, RV, RL)
    const hasScope = z >= 0 || ch >= 0 || vend >= 0 || line >= 0
    const PURF = computePURF(ds, RF)
    const baseFIN = computeFinancials(ds, RF, PURF)
    const FIN = hasScope ? computeScopedFIN(ds, idx, baseFIN) : baseFIN
    const scopeNote = hasScope ? 'Gastos asignados por participación en ventas' : ''
    const T = getT()
    const p = getPeriod(filters)
    const { months, NM } = ds

    const ar = FIN.ar[p.b], inv = FIN.inv[p.b], ap = FIN.ap[p.b]
    const nof = FIN.nof[p.b]
    const dso = FIN.dso[p.b], dio = FIN.dio[p.b], dpo = FIN.dpo[p.b], ccc = FIN.ccc[p.b]

    const pAr = FIN.ar[p.pb], pInv = FIN.inv[p.pb], pAp = FIN.ap[p.pb]
    const pNof = FIN.nof[p.pb]

    const find = `Capital de trabajo neto ${usd(nof)}. CCC: ${num(Math.round(ccc))} días (DSO ${num(Math.round(dso))} + DIO ${num(Math.round(dio))} − DPO ${num(Math.round(dpo))}).`

    const kpis = [
      { label: 'Cuentas por cobrar', value: usd(ar), delta: chip(ar / pAr - 1) + ' vs ' + p.py },
      { label: 'Inventario', value: usd(inv), delta: chip(inv / pInv - 1) + ' vs ' + p.py },
      { label: 'Cuentas por pagar', value: usd(ap), delta: chip(ap / pAp - 1) + ' vs ' + p.py },
      { label: 'Capital de trabajo neto', value: usd(nof), delta: chip(nof / pNof - 1) + ' vs ' + p.py },
      { label: 'Ciclo de conversión (días)', value: num(Math.round(ccc)), delta: `DSO ${num(Math.round(dso))} · DIO ${num(Math.round(dio))} · DPO ${num(Math.round(dpo))}` },
    ]

    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    return { p, T, find, kpis, ms, FIN, months, NM, ar, inv, ap, nof, dso, dio, dpo, ccc, scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const nofOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: 'Cuentas por cobrar', type: 'line', data: ms.map(m => FIN.ar[m]), symbol: 'none', lineStyle: { color: T.petrol, width: 2.5 }, itemStyle: { color: T.petrol } },
        { name: 'Inventario', type: 'line', data: ms.map(m => FIN.inv[m]), symbol: 'none', lineStyle: { color: T.sage, width: 2.5 }, itemStyle: { color: T.sage } },
        { name: 'Cuentas por pagar', type: 'line', data: ms.map(m => FIN.ap[m]), symbol: 'none', lineStyle: { color: T.terra, width: 2.5 }, itemStyle: { color: T.terra } },
        { name: 'NOF', type: 'line', data: ms.map(m => FIN.nof[m]), symbol: 'circle', symbolSize: 5, lineStyle: { color: T.wine, width: 2, type: [6, 3] }, itemStyle: { color: T.wine } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const cccOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? `${num(Math.round(v))} días` : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => `${num(Math.round(v))}d` }, splitLine: { lineStyle: { color: T.grid } } },
      series: [
        { name: 'DSO', type: 'bar', data: ms.map(m => FIN.dso[m]), itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] }, barWidth: '25%', stack: 'ccc' },
        { name: 'DIO', type: 'bar', data: ms.map(m => FIN.dio[m]), itemStyle: { color: T.sage, borderRadius: [4, 4, 0, 0] }, barWidth: '25%', stack: 'ccc' },
        { name: 'DPO', type: 'bar', data: ms.map(m => -FIN.dpo[m]), itemStyle: { color: T.terra + 'aa', borderRadius: [0, 0, 4, 4] }, barWidth: '25%' },
        { name: 'CCC', type: 'line', data: ms.map(m => FIN.ccc[m]), symbol: 'none', lineStyle: { color: T.wine, width: 2.5 }, itemStyle: { color: T.wine } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Componentes del capital de trabajo</h3>
          <p className="sub">AR, Inventario, AP y NOF</p>
          <div className="fig t"><div><Chart option={nofOption} /></div></div>
          <div className="legend">
            <span><i className="ln" style={{ background: T.petrol }}></i>AR</span>
            <span><i className="ln" style={{ background: T.sage }}></i>Inventario</span>
            <span><i className="ln" style={{ background: T.terra }}></i>AP</span>
            <span><i className="ln" style={{ background: T.wine }}></i>NOF</span>
          </div>
        </section>
        <section className="card">
          <h3>Ciclo de conversión de caja</h3>
          <p className="sub">DSO + DIO − DPO = CCC (días)</p>
          <div className="fig t"><div><Chart option={cccOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>DSO</span>
            <span><i style={{ background: T.sage }}></i>DIO</span>
            <span><i style={{ background: T.terra }}></i>DPO</span>
            <span><i className="ln" style={{ background: T.wine }}></i>CCC</span>
          </div>
        </section>
      </div>
    </>
  )
}
