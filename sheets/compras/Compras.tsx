'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, sum } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'compras')!
const SHEET = MOD.sheets.find(s => s.id === 'compras')!

export default function ComprasSheet() {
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
    const scopeNote = hasScope ? 'Compras proporcionales al alcance de ventas seleccionado' : ''
    const T = getT()
    const p = getPeriod(filters)
    const { FAM, months, NM } = ds

    const s = (a: ArrayLike<number>) => sum(a, p.a, p.b)
    const sp = (a: ArrayLike<number>) => sum(a, p.pa, p.pb)

    const pur = s(FIN.pur), ppur = sp(FIN.pur)
    const n = s(FIN.N), k = s(FIN.K)

    // Family purchases
    const famPur = FAM.map((f, fi) => ({
      name: f.n,
      v: sum(PURF[fi], p.a, p.b),
      pv: sum(PURF[fi], p.pa, p.pb),
    })).sort((a, b) => b.v - a.v)

    const find = `Compras del período: ${usd(pur)} (${chip(pur / ppur - 1)} vs ${p.py}). Ratio compras/ventas: ${pct(pur / (n || 1))}.`

    const kpis = [
      { label: 'Compras totales', value: usd(pur), delta: chip(pur / ppur - 1) + ' vs ' + p.py },
      { label: 'Ratio compras/ventas', value: pct(pur / (n || 1)), delta: '' },
      { label: 'Costo de ventas', value: usd(k), delta: pct(k / (n || 1)) + ' de ventas' },
      { label: 'Margen bruto implícito', value: pct((n - k) / (n || 1)), delta: '' },
    ]

    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    return { p, T, find, kpis, famPur, ms, FIN, PURF, months, NM, LC: LC(T), scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const purOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: 'Compras', type: 'bar', data: ms.map(m => FIN.pur[m]), itemStyle: { color: T.mist, borderRadius: [4, 4, 0, 0] }, barWidth: '50%' },
        { name: 'Costo de ventas', type: 'line', data: ms.map(m => FIN.K[m]), symbol: 'none', lineStyle: { color: T.terra, width: 2.5 } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const famOption = useMemo((): ChartOption => {
    const { T, famPur } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 130 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => usd(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: famPur.slice(0, 10).map(f => f.name), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [
        { name: 'Período actual', type: 'bar', barWidth: '45%', data: famPur.slice(0, 10).map(f => ({ value: f.v, itemStyle: { color: T.mist, borderRadius: [0, 4, 4, 0] } })) },
        { name: 'Año anterior', type: 'bar', barWidth: '45%', data: famPur.slice(0, 10).map(f => ({ value: f.pv, itemStyle: { color: T.line, borderRadius: [0, 4, 4, 0] } })) },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, famPur, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Compras y costo de ventas</h3>
          <p className="sub">Evolución mensual</p>
          <div className="fig t"><div><Chart option={purOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.mist }}></i>Compras</span>
            <span><i className="ln" style={{ background: T.terra }}></i>Costo ventas</span>
          </div>
        </section>
        <section className="card">
          <h3>Compras por familia</h3>
          <p className="sub">Top 10 familias · actual vs {p.py}</p>
          <div className="fig t"><div><Chart option={famOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Compras por familia</h3>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Familia</th>
                  <th className="n">{p.lab}</th>
                  <th className="n">{p.py}</th>
                  <th className="n">Variación</th>
                </tr>
              </thead>
              <tbody>
                {famPur.map((f, i) => (
                  <tr key={i}>
                    <td>{f.name}</td>
                    <td className="n">{usd(f.v)}</td>
                    <td className="n">{usd(f.pv)}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: f.pv ? chip(f.v / f.pv - 1) : '–' }} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}
