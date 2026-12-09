'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, esc } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'productos')!
const SHEET = MOD.sheets.find(s => s.id === 'penetracion')!

export default function PenetracionSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RF, RL } = rowIdx
    const { FAM, CL, facts: F } = ds

    const fams = group(ds, idx, RZ, i => RF[i], true, filters).sort((a, b) => b.n - a.n)
    const lines = group(ds, idx, RZ, i => RL[i], true, filters).sort((a, b) => b.n - a.n)

    // Total active clients
    const allCli = new Set(idx.map(i => F.C[i]))
    const totCli = allCli.size
    const totN = fams.reduce((s, f) => s + f.n, 0)

    // Family penetration = how many clients bought each family
    const famPen = fams.map(f => ({
      name: FAM[f.k]?.n ?? '',
      n: f.n, pct: f.n / (totN || 1),
      clients: f.cs?.size ?? 0,
      pen: (f.cs?.size ?? 0) / (totCli || 1),
      vr: f.vr,
    }))

    // Line mix
    const lineMix = lines.map(l => ({ name: ds.LN[l.k] ?? '', n: l.n, pct: l.n / (totN || 1) }))

    const topFam = famPen[0]
    const find = `${totCli} clientes activos. Familia con mayor penetración: ${topFam?.name ?? ''} (${topFam ? pct(topFam.pen) : '–'} de clientes).`

    const kpis = [
      { label: 'Clientes activos', value: String(totCli), delta: '' },
      { label: 'Familias vendidas', value: String(famPen.filter(f => f.clients > 0).length), delta: `de ${FAM.length}` },
      { label: 'Penetración más alta', value: topFam ? pct(topFam.pen) : '–', delta: topFam?.name ?? '' },
      { label: 'Familias vendidas/cliente', value: (famPen.reduce((s, f) => s + f.clients, 0) / (totCli || 1)).toFixed(1), delta: 'promedio' },
    ]

    return { p, T, find, kpis, famPen, lineMix, LC: LC(T) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const penOption = useMemo((): ChartOption => {
    const { T, famPen } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 130 },
      tooltip: { ...tip(T), trigger: 'axis', formatter: (qs: { name: string; value: number; seriesName: string }[]) => `${qs[0]?.name}<br>${qs.map(q => `${q.seriesName}: ${q.seriesName.includes('%') ? pct(q.value) : String(q.value)}`).join('<br>')}` },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: famPen.slice(0, 15).map(f => f.name), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [
        { name: 'Penetración %', type: 'bar', barWidth: '55%', data: famPen.slice(0, 15).map(f => ({ value: f.pen, itemStyle: { color: T.petrol, borderRadius: [0, 4, 4, 0] } })), label: { show: true, position: 'right', formatter: (q: { value: number }) => pct(q.value), color: T.ink, fontSize: 11 } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const mixOption = useMemo((): ChartOption => {
    const { T, lineMix, LC: lc } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      tooltip: { ...tip(T), trigger: 'item', valueFormatter: (v: unknown) => typeof v === 'number' ? `${usd(v)} (${pct(v / (computed.lineMix.reduce((s, l) => s + l.n, 0) || 1))})` : String(v) },
      series: [{
        type: 'pie', radius: ['35%', '65%'],
        data: lineMix.map((l, i) => ({ name: l.name, value: l.n, itemStyle: { color: lc[i % lc.length] } })),
        itemStyle: { borderRadius: 4, borderWidth: 2, borderColor: T.panel },
        label: { formatter: (q: { name: string; percent: number }) => `${q.name}\n${q.percent.toFixed(1)}%`, fontSize: 11, color: T.ink },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, famPen } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Penetración por familia</h3>
          <p className="sub">% de clientes que compran cada familia</p>
          <div className="fig t"><div><Chart option={penOption} /></div></div>
        </section>
        <section className="card">
          <h3>Mix por línea</h3>
          <p className="sub">Participación en ventas</p>
          <div className="fig t"><div><Chart option={mixOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Penetración por familia</h3>
          <p className="sub">Detalle de adopción y ventas</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Familia</th>
                  <th className="n">Clientes</th>
                  <th className="n">Penetración</th>
                  <th className="n">Ventas</th>
                  <th className="n">Mix</th>
                  <th className="n">vs {p.py}</th>
                </tr>
              </thead>
              <tbody>
                {famPen.map((f, i) => (
                  <tr key={i}>
                    <td>{esc(f.name)}</td>
                    <td className="n">{f.clients}</td>
                    <td className="n">{pct(f.pen)}</td>
                    <td className="n">{usd(f.n)}</td>
                    <td className="n">{pct(f.pct)}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: isFinite(f.vr) ? chip(f.vr) : '–' }} />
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
