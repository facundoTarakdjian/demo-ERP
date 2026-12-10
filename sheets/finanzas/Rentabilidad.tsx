'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, sum } from '@/lib/models/aggregations'
import { getT, LC, heat } from '@/lib/palette'
import { usd, pct, chip, sg, esc } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, CH, ZONES } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'finanzas')!
const SHEET = MOD.sheets.find(s => s.id === 'rentabilidad')!

// Zone logistics factor
const ZF = [1, 1.2, 1.15, 1.35, 1.5, 1.45, 1.8]

export default function RentabilidadSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RC } = rowIdx
    const { CL, FAM, facts: F } = ds

    const s = (a: ArrayLike<number>) => sum(a, p.a, p.b)

    const cls = group(ds, idx, RZ, i => F.C[i], false, filters).sort((a, b) => b.n - a.n)
    const chs = group(ds, idx, RZ, i => RC[i], false, filters).sort((a, b) => b.n - a.n)
    const fams = group(ds, idx, RZ, i => rowIdx.RF[i], false, filters).sort((a, b) => b.n - a.n)
    const zns = group(ds, idx, RZ, i => RZ[i], false, filters).sort((a, b) => b.n - a.n)

    const totN = cls.reduce((s2, c) => s2 + c.n, 0)
    const totK = cls.reduce((s2, c) => s2 + c.c, 0)
    const avgMg = totN ? (totN - totK) / totN : 0

    const best = cls[0], worst = [...cls].sort((a, b) => a.mg - b.mg)[0]
    const find = `Margen bruto promedio ${pct(avgMg)}. ${best ? `${esc(CL[best.k]?.n ?? '')} lidera en ventas (${usd(best.n)}).` : ''}`

    const kpis = [
      { label: 'Margen bruto promedio', value: pct(avgMg), delta: '' },
      { label: 'Clientes rentables (>30%)', value: String(cls.filter(c => c.mg > 0.3).length), delta: `de ${cls.length} activos` },
      { label: 'Margen canal más alto', value: chs.length ? pct(Math.max(...chs.map(c => c.mg))) : '–', delta: chs.length ? CH[chs.reduce((mx, c) => c.mg > mx.mg ? c : mx).k] : '' },
      { label: 'Familia más rentable', value: fams.length ? pct(fams.reduce((mx, f) => f.mg > mx.mg ? f : mx).mg) : '–', delta: fams.length ? FAM[fams.reduce((mx, f) => f.mg > mx.mg ? f : mx).k]?.n ?? '' : '' },
    ]

    // Scatter data: n vs mg per client
    const scatter = cls.slice(0, 80).map(c => {
      const cl = CL[c.k]
      return { x: c.n, y: c.mg, name: cl?.n ?? '', ch: cl?.ch ?? 0 }
    })

    // Channel margin bars
    const chMg = chs.map(c => ({ name: CH[c.k], mg: c.mg, n: c.n }))

    // Zone margin table
    const znRows = ZONES.map((zn, zi) => {
      const o = zns.find(x => x.k === zi)
      return { name: zn, n: o?.n ?? 0, mg: o?.mg ?? 0, vr: o?.vr ?? NaN }
    })

    return { p, T, find, kpis, scatter, chMg, znRows, cls, avgMg, LC: LC(T), CL, FAM, CH }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const scOption = useMemo((): ChartOption => {
    const { T, scatter, LC: lc, avgMg } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      legend: { top: 4, right: 10, textStyle: { color: T.mut, fontSize: 11 } },
      tooltip: {
        ...tip(T), trigger: 'item',
        formatter: (q: { data: [number, number, string] }) =>
          `<b>${esc(q.data[2])}</b><br>Ventas: ${usd(q.data[0])}<br>Margen: ${pct(q.data[1])}`,
      },
      xAxis: { type: 'value', name: 'Ventas', nameTextStyle: { color: T.mut, fontSize: 10 }, axisLabel: { color: T.mut, formatter: (v: number) => usd(v) }, splitLine: { show: false } },
      yAxis: { type: 'value', name: 'Margen', nameTextStyle: { color: T.mut, fontSize: 10 }, axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } },
        markLine: {
          silent: true, symbol: 'none',
          data: [{ yAxis: 0.3 }],
          lineStyle: { color: T.terra, type: 'dashed' as const, width: 1.5 },
          label: { show: true, formatter: 'Meta 30%', color: T.terra, fontSize: 10 },
        },
      },
      series: CH.map((name, ci) => ({
        name,
        type: 'scatter',
        data: scatter.filter(d => d.ch === ci).map(d => [d.x, d.y, d.name] as [number, number, string]),
        symbolSize: 9,
        itemStyle: { color: lc[ci] ?? T.mist, opacity: 0.78 },
      })),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const chOption = useMemo((): ChartOption => {
    const { T, chMg } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 100 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: ycat(T, chMg.map(c => c.name)),
      series: [{
        type: 'bar',
        data: chMg.map(c => ({ value: c.mg, itemStyle: { color: c.mg > 0.3 ? T.petrol : T.terra, borderRadius: [0, 4, 4, 0] } })),
        barWidth: '55%',
        label: { show: true, position: 'right', formatter: (q: { value: number }) => pct(q.value), color: T.ink, fontSize: 11 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, znRows, cls, avgMg, CL, CH: CHArr } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Clientes: ventas vs margen</h3>
          <p className="sub">Dispersión de {cls.slice(0, 80).length} clientes principales</p>
          <div className="fig t"><div><Chart option={scOption} /></div></div>
        </section>
        <section className="card">
          <h3>Margen bruto por canal</h3>
          <p className="sub">Ordenado por volumen de ventas</p>
          <div className="fig t"><div><Chart option={chOption} /></div></div>
        </section>
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Margen por zona</h3>
          <p className="sub">Ajustado por factor logístico</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Zona</th>
                  <th className="n">Ventas</th>
                  <th className="n">Margen bruto</th>
                  <th className="n">vs {p.py}</th>
                  <th className="n">Factor log.</th>
                </tr>
              </thead>
              <tbody>
                {znRows.map((r, zi) => (
                  <tr key={zi}>
                    <td><b>{r.name}</b></td>
                    <td className="n">{r.n > 0 ? usd(r.n) : '–'}</td>
                    <td className="n" style={{ background: r.n > 0 ? heat(T, (r.mg - 0.2) / 0.3) : '' }}>{r.n > 0 ? pct(r.mg) : '–'}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: r.n > 0 && isFinite(r.vr) ? chip(r.vr) : '–' }} />
                    <td className="n">{ZF[zi]?.toFixed(2) ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h3>Top 15 clientes por margen</h3>
          <p className="sub">Ordenados por margen bruto</p>
          <div className="tw" style={{ maxHeight: 400 }}>
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Ventas</th>
                  <th className="n">Margen</th>
                  <th className="n">Canal</th>
                </tr>
              </thead>
              <tbody>
                {[...cls].sort((a, b) => b.mg - a.mg).slice(0, 15).map((c, i) => {
                  const cl = CL[c.k]
                  return (
                    <tr key={i}>
                      <td>{esc(cl?.n ?? '')}</td>
                      <td className="n">{usd(c.n)}</td>
                      <td className="n" style={{ background: heat(T, (c.mg - 0.2) / 0.3) }}>{pct(c.mg)}</td>
                      <td className="n">{CHArr[cl?.ch ?? 0]}</td>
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
