'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, sum } from '@/lib/models/aggregations'
import { getT, LC, heat } from '@/lib/palette'
import { usd, pct, chip, esc } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'productos')!
const SHEET = MOD.sheets.find(s => s.id === 'margenes')!

export default function MargenesSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RL, RF } = rowIdx
    const { FAM, P, facts: F } = ds

    const fams = group(ds, idx, RZ, i => RF[i], false, filters).sort((a, b) => b.n - a.n)
    const lines = group(ds, idx, RZ, i => RL[i], false, filters).sort((a, b) => b.n - a.n)
    const prods = group(ds, idx, RZ, i => F.P[i], false, filters).sort((a, b) => b.n - a.n)

    const totN = fams.reduce((s, f) => s + f.n, 0)
    const totK = fams.reduce((s, f) => s + f.c, 0)
    const avgMg = totN ? (totN - totK) / totN : 0

    const bestFam = fams.reduce((mx, f) => f.mg > mx.mg ? f : mx, fams[0] || { mg: 0, k: 0 })
    const find = `Margen bruto promedio ${pct(avgMg)}. Familia más rentable: ${bestFam ? (FAM[bestFam.k]?.n ?? '') : '–'} (${bestFam ? pct(bestFam.mg) : '–'}).`

    const kpis = [
      { label: 'Margen bruto promedio', value: pct(avgMg), delta: '' },
      { label: 'Familia más rentable', value: bestFam ? pct(bestFam.mg) : '–', delta: bestFam ? (FAM[bestFam.k]?.n ?? '') : '' },
      { label: 'Productos con margen >40%', value: String(prods.filter(p2 => p2.mg > 0.4).length), delta: `de ${prods.length} SKUs` },
      { label: 'Productos con margen <15%', value: String(prods.filter(p2 => p2.mg < 0.15).length), delta: 'revisar política' },
    ]

    // Family table
    const famRows = fams.map(f => ({
      name: FAM[f.k]?.n ?? '',
      n: f.n, k: f.c, mg: f.mg, vr: f.vr, pct: f.n / (totN || 1),
    }))

    // Line margin bars
    const lineRows = lines.map(l => ({
      name: ds.LN[l.k] ?? '',
      mg: l.mg, n: l.n,
    }))

    return { p, T, find, kpis, famRows, lineRows, prods, avgMg, LC: LC(T), P, FAM }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const lineOption = useMemo((): ChartOption => {
    const { T, lineRows } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 100 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: ycat(T, lineRows.map(l => l.name)),
      series: [{
        type: 'bar', barWidth: '55%',
        data: lineRows.map(l => ({ value: l.mg, itemStyle: { color: l.mg > 0.3 ? T.petrol : l.mg > 0.15 ? T.sand : T.wine, borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: 'right', formatter: (q: { value: number }) => pct(q.value), color: T.ink, fontSize: 11 },
        markLine: { silent: true, symbol: 'none', data: [{ xAxis: 0.3 }], lineStyle: { color: T.terra, type: 'dashed' as const }, label: { show: false } },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const famOption = useMemo((): ChartOption => {
    const { T, famRows } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 120 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: ycat(T, famRows.map(f => f.name).slice(0, 12)),
      series: [{
        type: 'bar', barWidth: '55%',
        data: famRows.slice(0, 12).map(f => ({ value: f.mg, itemStyle: { color: f.mg > 0.35 ? T.petrol : f.mg > 0.2 ? T.sage : T.terra, borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: 'right', formatter: (q: { value: number }) => pct(q.value), color: T.ink, fontSize: 11 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, famRows, prods, P } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Margen por línea</h3>
          <p className="sub">Margen bruto por línea de productos</p>
          <div className="fig t"><div><Chart option={lineOption} /></div></div>
        </section>
        <section className="card">
          <h3>Margen por familia</h3>
          <p className="sub">Top 12 familias por margen</p>
          <div className="fig t"><div><Chart option={famOption} /></div></div>
        </section>
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Familias</h3>
          <p className="sub">Detalle por familia</p>
          <div className="tw" style={{ maxHeight: 400 }}>
            <table>
              <thead>
                <tr>
                  <th>Familia</th>
                  <th className="n">Ventas</th>
                  <th className="n">Participación</th>
                  <th className="n">Margen</th>
                  <th className="n">vs {p.py}</th>
                </tr>
              </thead>
              <tbody>
                {famRows.map((f, i) => (
                  <tr key={i}>
                    <td>{esc(f.name)}</td>
                    <td className="n">{usd(f.n)}</td>
                    <td className="n">{pct(f.pct)}</td>
                    <td className="n" style={{ background: heat(T, (f.mg - 0.15) / 0.35) }}>{pct(f.mg)}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: isFinite(f.vr) ? chip(f.vr) : '–' }} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h3>Top SKUs por margen</h3>
          <p className="sub">Productos con mejor margen bruto</p>
          <div className="tw" style={{ maxHeight: 400 }}>
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="n">Ventas</th>
                  <th className="n">Margen</th>
                </tr>
              </thead>
              <tbody>
                {[...prods].sort((a, b) => b.mg - a.mg).slice(0, 15).map((pr, i) => (
                  <tr key={i}>
                    <td>
                      <span className="nm">{esc(P[pr.k]?.n ?? '')}</span>
                      <span className="mt">{P[pr.k]?.code ?? ''}</span>
                    </td>
                    <td className="n">{usd(pr.n)}</td>
                    <td className="n" style={{ background: heat(T, (pr.mg - 0.2) / 0.4) }}>{pct(pr.mg)}</td>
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
