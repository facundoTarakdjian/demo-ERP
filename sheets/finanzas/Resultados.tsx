'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, sum } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, sg, spp, ax, axp, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'finanzas')!
const SHEET = MOD.sheets.find(s => s.id === 'resultados')!

export default function ResultadosSheet() {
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

    const s = (a: ArrayLike<number>) => sum(a, p.a, p.b)
    const sp = (a: ArrayLike<number>) => sum(a, p.pa, p.pb)

    const n = s(FIN.N), pn = sp(FIN.N)
    const g = s(FIN.G), k = s(FIN.K)
    const com = s(FIN.com), log2 = s(FIN.log), sue = s(FIN.sue), otr = s(FIN.otr), dep = s(FIN.dep), int = s(FIN.int)
    const ebitda = s(FIN.ebitda), ebt = s(FIN.ebt), tax = s(FIN.tax), net = s(FIN.net)

    const mg = n ? (n - k) / n : 0
    const pmg = pn ? (sp(FIN.N) - sp(FIN.K)) / sp(FIN.N) : 0
    const me = n ? ebitda / n : 0

    const find = `Ventas netas ${usd(n)} (${sg(n / pn - 1)} vs ${p.py}). EBITDA ${usd(ebitda)}, margen ${pct(me)}. Resultado neto ${usd(net)}.`

    const kpis = [
      { label: 'Ventas netas', value: usd(n), delta: chip(n / pn - 1) + ' vs ' + p.py },
      { label: 'Margen bruto', value: pct(mg), delta: spp(mg - pmg) + ' vs ' + p.py },
      { label: 'EBITDA', value: usd(ebitda), delta: pct(me) + ' del ingreso' },
      { label: 'Resultado neto', value: usd(net), delta: pct(n ? net / n : 0) + ' del ingreso' },
      { label: 'Gastos operativos', value: usd(com + log2 + sue + otr), delta: pct(n ? (com + log2 + sue + otr) / n : 0) + ' de ventas' },
      { label: 'Intereses e impuestos', value: usd(dep + int + tax), delta: pct(n ? (dep + int + tax) / n : 0) + ' de ventas' },
    ]

    // Monthly data
    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)
    const labMs = ms.map(m => mlab(months, NM, m))

    // P&L summary rows
    const rows = [
      { label: 'Ventas netas', v: n, pv: pn, arr: FIN.N },
      { label: 'Costo de ventas', v: k, pv: sp(FIN.K), arr: FIN.K },
      { label: 'Margen bruto', v: n - k, pv: pn - sp(FIN.K), arr: null, isSub: true },
      { label: 'Comisiones', v: com, pv: sp(FIN.com), arr: FIN.com },
      { label: 'Logística', v: log2, pv: sp(FIN.log), arr: FIN.log },
      { label: 'Sueldos', v: sue, pv: sp(FIN.sue), arr: FIN.sue },
      { label: 'Otros gastos', v: otr, pv: sp(FIN.otr), arr: FIN.otr },
      { label: 'EBITDA', v: ebitda, pv: sp(FIN.ebitda), arr: null, isSub: true },
      { label: 'Depreciaciones', v: dep, pv: sp(FIN.dep), arr: FIN.dep },
      { label: 'Intereses', v: int, pv: sp(FIN.int), arr: FIN.int },
      { label: 'EBT', v: ebt, pv: sp(FIN.ebt), arr: null, isSub: true },
      { label: 'Impuesto a las ganancias', v: tax, pv: sp(FIN.tax), arr: FIN.tax },
      { label: 'Resultado neto', v: net, pv: sp(FIN.net), arr: null, isSub: true },
    ]

    return { p, T, find, kpis, ms, labMs, FIN, rows, n, k, ebitda, net, months, NM, LC: LC(T), scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const evOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: 'Ventas netas', type: 'bar', data: ms.map(m => FIN.N[m]), itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] }, barWidth: '45%' },
        { name: 'Costo de ventas', type: 'bar', data: ms.map(m => FIN.K[m]), itemStyle: { color: T.terra + 'aa', borderRadius: [4, 4, 0, 0] }, barWidth: '45%', stack: 'cost' },
        { name: 'EBITDA', type: 'line', data: ms.map(m => FIN.ebitda[m]), symbol: 'none', lineStyle: { color: T.sage, width: 2.5 }, itemStyle: { color: T.sage } },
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
        { type: 'value', name: 'EBITDA/Neto', nameTextStyle: { color: T.mut, fontSize: 10 }, splitLine: { show: false }, axisLabel: { color: T.mut, fontSize: 11, formatter: (v: number) => axp(v) }, min: 0, max: 0.12, position: 'right' },
      ],
      series: [
        { name: 'Margen bruto', type: 'line', yAxisIndex: 0, data: ms.map(m => FIN.N[m] ? (FIN.N[m] - FIN.K[m]) / FIN.N[m] : 0), symbol: 'circle', symbolSize: 5, lineStyle: { color: T.petrol, width: 2.5 }, itemStyle: { color: T.petrol } },
        { name: 'Margen EBITDA', type: 'line', yAxisIndex: 1, data: ms.map(m => FIN.N[m] ? FIN.ebitda[m] / FIN.N[m] : 0), symbol: 'circle', symbolSize: 5, lineStyle: { color: T.sage, width: 2.5 }, itemStyle: { color: T.sage } },
        { name: 'Margen neto', type: 'line', yAxisIndex: 1, data: ms.map(m => FIN.N[m] ? FIN.net[m] / FIN.N[m] : 0), symbol: 'circle', symbolSize: 4, lineStyle: { color: T.terra, width: 2 }, itemStyle: { color: T.terra } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, rows, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Ventas, costo y EBITDA</h3>
          <p className="sub">{p.lab}</p>
          <div className="fig t"><div><Chart option={evOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Ventas netas</span>
            <span><i style={{ background: T.terra + 'aa' }}></i>Costo ventas</span>
            <span><i className="ln" style={{ background: T.sage }}></i>EBITDA</span>
          </div>
        </section>
        <section className="card">
          <h3>Márgenes</h3>
          <p className="sub">Bruto, EBITDA y neto sobre ventas</p>
          <div className="fig t"><div><Chart option={mgOption} /></div></div>
          <div className="legend">
            <span><i className="ln" style={{ background: T.petrol }}></i>Margen bruto</span>
            <span><i className="ln" style={{ background: T.sage }}></i>EBITDA</span>
            <span><i className="ln" style={{ background: T.terra }}></i>Neto</span>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Estado de resultados</h3>
          <p className="sub">{p.lab} · comparado con {p.py}</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Concepto</th>
                  <th className="n">{p.py + 1}</th>
                  <th className="n">{p.py}</th>
                  <th className="n">Variación</th>
                  <th className="n">% sobre ventas</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={r.isSub ? 'sub-row' : ''}>
                    <td><b>{r.label}</b></td>
                    <td className="n">{usd(r.v)}</td>
                    <td className="n">{usd(r.pv)}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: r.pv ? chip(r.v / r.pv - 1) : '–' }} />
                    <td className="n">{computed.n ? pct(r.v / computed.n) : '–'}</td>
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
