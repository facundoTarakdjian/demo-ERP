'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, sum } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, spp, esc } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, CH } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'productos')!
const SHEET = MOD.sheets.find(s => s.id === 'descuentos')!

// Discount policy ceiling by channel
const TOPE = [0.14, 0.11, 0.15, 0.10, 0.10]

export default function DescuentosSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RC } = rowIdx
    const { CL, facts: F } = ds

    const s = (a: ArrayLike<number>) => sum(a, p.a, p.b)
    const sp = (a: ArrayLike<number>) => sum(a, p.pa, p.pb)

    // Channel discount
    const chs = group(ds, idx, RZ, i => RC[i], false, filters).sort((a, b) => b.n - a.n)
    // Client discount exceptions
    const cls = group(ds, idx, RZ, i => F.C[i], false, filters)
      .map(c => ({ ...c, cl: CL[c.k], ch: CL[c.k]?.ch ?? 0 }))
      .filter(c => {
        const tope = TOPE[c.ch] ?? 0.14
        return c.ds > tope
      })
      .sort((a, b) => b.ds - a.ds)

    const totG = s(F.G), totN = s(F.N)
    const avgDs = totG ? (totG - totN) / totG : 0
    const prevG = sp(F.G), prevN = sp(F.N)
    const prevDs = prevG ? (prevG - prevN) / prevG : 0

    const exceptCount = cls.length
    const find = `Descuento promedio ${pct(avgDs)} (${spp(avgDs - prevDs)} vs ${p.py}). ${exceptCount} clientes exceden la política de descuentos.`

    const kpis = [
      { label: 'Descuento promedio', value: pct(avgDs), delta: spp(avgDs - prevDs) + ' vs ' + p.py },
      { label: 'Excepciones a política', value: String(exceptCount), delta: `${pct(exceptCount / (cls.length + (chs.length || 1)), 0)} de clientes activos` },
      { label: 'Canal con más descuento', value: chs.length ? pct(Math.max(...chs.map(c => c.ds))) : '–', delta: chs.length ? CH[chs.reduce((mx, c) => c.ds > mx.ds ? c : mx).k] : '' },
      { label: 'Margen perdido por exceso', value: usd(cls.reduce((s2, c) => s2 + c.n * Math.max(0, c.ds - (TOPE[c.ch] ?? 0.14)), 0)), delta: 'vs política' },
    ]

    // Channel ds bars
    const chDs = chs.map(c => ({ name: CH[c.k], ds: c.ds, tope: TOPE[c.k] ?? 0.14 }))

    return { p, T, find, kpis, chDs, cls, avgDs, CH }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const chOption = useMemo((): ChartOption => {
    const { T, chDs } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 120 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: ycat(T, chDs.map(c => c.name)),
      series: [
        {
          name: 'Descuento real', type: 'bar', barWidth: '45%',
          data: chDs.map(c => ({ value: c.ds, itemStyle: { color: c.ds > c.tope ? T.wine : T.petrol, borderRadius: [0, 4, 4, 0] } })),
          label: { show: true, position: 'right', formatter: (q: { value: number }) => pct(q.value), color: T.ink, fontSize: 11 },
        },
        {
          name: 'Tope política', type: 'scatter',
          data: chDs.map((c, i) => [c.tope, i]),
          symbol: 'line', symbolSize: [2, 20], itemStyle: { color: T.terra },
        },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, cls, chDs } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Descuento por canal</h3>
          <p className="sub">Real vs tope de política</p>
          <div className="fig t"><div><Chart option={chOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Dentro de política</span>
            <span><i style={{ background: T.wine }}></i>Excede política</span>
            <span style={{ color: T.terra }}>| Tope</span>
          </div>
        </section>
        <section className="card">
          <h3>Excepciones a la política</h3>
          <p className="sub">{cls.length} clientes con descuento fuera de política</p>
          <div className="tw" style={{ maxHeight: 400 }}>
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Canal</th>
                  <th className="n">Descuento</th>
                  <th className="n">Tope</th>
                  <th className="n">Exceso</th>
                  <th className="n">Ventas</th>
                </tr>
              </thead>
              <tbody>
                {cls.slice(0, 20).map((c, i) => {
                  const tope = TOPE[c.ch] ?? 0.14
                  return (
                    <tr key={i}>
                      <td>
                        <span className="clink" data-cli={String(c.k)} style={{ cursor: 'pointer', fontWeight: 600 }}>{esc(c.cl?.n ?? '')}</span>
                      </td>
                      <td className="n">{CH[c.ch]}</td>
                      <td className="n t-dn">{pct(c.ds)}</td>
                      <td className="n">{pct(tope)}</td>
                      <td className="n t-dn">{spp(c.ds - tope)}</td>
                      <td className="n">{usd(c.n)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}
