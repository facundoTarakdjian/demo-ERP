'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT } from '@/lib/palette'
import { usd, pct, chip, axp, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'finanzas')!
const SHEET = MOD.sheets.find(s => s.id === 'mensual')!

export default function MensualSheet() {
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

    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    const find = `P&L mes a mes del período ${p.lab}. ${ms.length} meses presentados.`

    return { p, T, find, ms, FIN, months, NM, scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const plOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: 'Ventas netas', type: 'bar', data: ms.map(m => FIN.N[m]), itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] }, barWidth: '30%' },
        { name: 'EBITDA', type: 'bar', data: ms.map(m => FIN.ebitda[m]), itemStyle: { color: T.sage, borderRadius: [4, 4, 0, 0] }, barWidth: '30%' },
        { name: 'Resultado neto', type: 'bar', data: ms.map(m => FIN.net[m]), itemStyle: { color: T.terra, borderRadius: [4, 4, 0, 0] }, barWidth: '30%' },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const mgOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, right: 50 },
      legend: { top: 4, right: 10, textStyle: { color: T.mut, fontSize: 11 } },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? axp(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: [
        { type: 'value', name: 'Bruto', nameTextStyle: { color: T.mut, fontSize: 10 }, splitLine: { lineStyle: { color: T.grid } }, axisLabel: { color: T.mut, fontSize: 11, formatter: (v: number) => axp(v) }, min: 0, max: 0.35 },
        { type: 'value', name: 'EBITDA', nameTextStyle: { color: T.mut, fontSize: 10 }, splitLine: { show: false }, axisLabel: { color: T.mut, fontSize: 11, formatter: (v: number) => axp(v) }, min: 0, max: 0.15, position: 'right' },
      ],
      series: [
        { name: 'Margen bruto', type: 'bar', yAxisIndex: 0, data: ms.map(m => FIN.N[m] ? (FIN.N[m] - FIN.K[m]) / FIN.N[m] : 0), itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] }, barWidth: '50%' },
        { name: 'Margen EBITDA', type: 'line', yAxisIndex: 1, data: ms.map(m => FIN.N[m] ? FIN.ebitda[m] / FIN.N[m] : 0), symbol: 'circle', symbolSize: 5, lineStyle: { color: T.sage, width: 2.5 }, itemStyle: { color: T.sage } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, ms, FIN, months, NM, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Resultado por mes</h3>
          <p className="sub">Ventas netas, EBITDA y resultado neto</p>
          <div className="fig t"><div><Chart option={plOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Ventas netas</span>
            <span><i style={{ background: T.sage }}></i>EBITDA</span>
            <span><i style={{ background: T.terra }}></i>Resultado neto</span>
          </div>
        </section>
        <section className="card">
          <h3>Márgenes mensuales</h3>
          <p className="sub">Margen bruto y EBITDA sobre ventas</p>
          <div className="fig t"><div><Chart option={mgOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>P&amp;L mes a mes</h3>
          <p className="sub">{p.lab}</p>
          <div className="tw" style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Concepto</th>
                  {ms.map(m => <th key={m} className="n">{mlab(months, NM, m)}</th>)}
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'Ventas netas', arr: FIN.N, bold: true },
                  { label: 'Costo de ventas', arr: FIN.K },
                  { label: 'Margen bruto', arr: ms.map(m => FIN.N[m] - FIN.K[m]) as unknown as number[], bold: true },
                  { label: 'Comisiones', arr: FIN.com },
                  { label: 'Logística', arr: FIN.log },
                  { label: 'Sueldos', arr: FIN.sue },
                  { label: 'Otros gastos', arr: FIN.otr },
                  { label: 'EBITDA', arr: FIN.ebitda, bold: true },
                  { label: 'Depreciaciones', arr: FIN.dep },
                  { label: 'Intereses', arr: FIN.int },
                  { label: 'Resultado neto', arr: FIN.net, bold: true },
                ].map((row, ri) => (
                  <tr key={ri}>
                    <td>{row.bold ? <b>{row.label}</b> : row.label}</td>
                    {ms.map(m => (
                      <td key={m} className={`n ${!row.bold && row.arr[m] < 0 ? 't-dn' : ''}`}>
                        {row.bold ? <b>{usd(row.arr[m])}</b> : usd(row.arr[m])}
                      </td>
                    ))}
                  </tr>
                ))}
                {/* margin row */}
                <tr>
                  <td><em>Margen bruto %</em></td>
                  {ms.map(m => <td key={m} className="n"><em>{FIN.N[m] ? pct((FIN.N[m] - FIN.K[m]) / FIN.N[m]) : '–'}</em></td>)}
                </tr>
                <tr>
                  <td><em>Margen EBITDA %</em></td>
                  {ms.map(m => <td key={m} className="n"><em>{FIN.N[m] ? pct(FIN.ebitda[m] / FIN.N[m]) : '–'}</em></td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}
