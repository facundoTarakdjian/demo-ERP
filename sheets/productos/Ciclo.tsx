'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, byMonth, sum } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, sg, esc, mlab } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'productos')!
const SHEET = MOD.sheets.find(s => s.id === 'ciclo')!

export default function CicloSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ } = rowIdx
    const { P, FAM, months, NM, facts: F } = ds

    const fams = group(ds, idx, RZ, i => rowIdx.RF[i], false, filters)
    const FM = byMonth(ds, idx, i => rowIdx.RF[i], FAM.length)

    // Growth and trend per family
    const famGrowth = fams.map(f => {
      const vals = Array.from(FM[f.k]).slice(p.a, p.b + 1)
      const prev = Array.from(FM[f.k]).slice(p.pa, p.pb + 1)
      const n = vals.reduce((s, v) => s + v, 0)
      const pn = prev.reduce((s, v) => s + v, 0)
      const vr = pn ? n / pn - 1 : NaN
      // Simple growth trend: compare first half vs second half of period
      const half = Math.floor(vals.length / 2)
      const h1 = vals.slice(0, half).reduce((s, v) => s + v, 0) / (half || 1)
      const h2 = vals.slice(half).reduce((s, v) => s + v, 0) / (vals.length - half || 1)
      const trend = h1 ? (h2 - h1) / h1 : 0
      return { k: f.k, name: FAM[f.k]?.n ?? '', n, pn, vr, trend }
    }).sort((a, b) => b.n - a.n)

    // Classify lifecycle stage
    const famStage = famGrowth.map(f => {
      let stage: string
      if (!isFinite(f.vr)) stage = 'Nuevo'
      else if (f.vr > 0.15 && f.trend > 0) stage = 'Crecimiento'
      else if (f.vr > -0.05 && f.trend >= -0.1) stage = 'Madurez'
      else if (f.vr < -0.1 || f.trend < -0.15) stage = 'Declive'
      else stage = 'Estabilidad'
      return { ...f, stage }
    })

    const stageColors: Record<string, string> = {
      Crecimiento: T.sage, Madurez: T.petrol, Estabilidad: T.mist, Declive: T.wine, Nuevo: T.sand,
    }

    const growing = famStage.filter(f => f.stage === 'Crecimiento').length
    const declining = famStage.filter(f => f.stage === 'Declive').length
    const find = `${growing} familias en crecimiento, ${declining} en declive. Período ${p.lab}.`

    const kpis = [
      { label: 'En crecimiento', value: String(growing), delta: '' },
      { label: 'En madurez', value: String(famStage.filter(f => f.stage === 'Madurez').length), delta: '' },
      { label: 'En declive', value: String(declining), delta: 'revisar' },
      { label: 'Nuevos/reactivados', value: String(famStage.filter(f => f.stage === 'Nuevo').length), delta: '' },
    ]

    // Monthly totals for top families
    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    return { p, T, find, kpis, famStage, stageColors, FM, ms, months, NM, LC: LC(T) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const growthOption = useMemo((): ChartOption => {
    const { T, famStage, stageColors } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 130 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? sg(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => sg(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: famStage.slice(0, 12).map(f => f.name), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [{
        type: 'bar', barWidth: '55%',
        data: famStage.slice(0, 12).map(f => ({ value: f.vr, itemStyle: { color: stageColors[f.stage] ?? T.mist, borderRadius: f.vr >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] } })),
        label: { show: true, position: (f: { dataIndex: number }) => (famStage[f.dataIndex]?.vr ?? 0) >= 0 ? 'right' : 'left', formatter: (q: { value: number }) => sg(q.value), color: T.ink, fontSize: 11 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const trendOption = useMemo((): ChartOption => {
    const { T, famStage, FM, ms, months, NM, LC: lc } = computed
    const top5 = famStage.slice(0, 5)
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: top5.map((f, i) => ({
        name: f.name, type: 'line', data: ms.map(m => FM[f.k][m]),
        symbol: 'none', lineStyle: { color: lc[i % lc.length], width: 2 }, itemStyle: { color: lc[i % lc.length] },
      })),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, famStage, stageColors } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Crecimiento por familia</h3>
          <p className="sub">Variación vs {p.py}</p>
          <div className="fig t"><div><Chart option={growthOption} /></div></div>
        </section>
        <section className="card">
          <h3>Tendencia top 5 familias</h3>
          <p className="sub">Evolución mensual</p>
          <div className="fig t"><div><Chart option={trendOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Ciclo de vida por familia</h3>
          <p className="sub">Clasificación basada en crecimiento y tendencia</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Familia</th>
                  <th className="n">Ventas</th>
                  <th className="n">vs {p.py}</th>
                  <th className="n">Tendencia</th>
                  <th className="n">Etapa</th>
                </tr>
              </thead>
              <tbody>
                {famStage.map((f, i) => (
                  <tr key={i}>
                    <td>{esc(f.name)}</td>
                    <td className="n">{usd(f.n)}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: isFinite(f.vr) ? chip(f.vr) : '–' }} />
                    <td className="n" dangerouslySetInnerHTML={{ __html: chip(f.trend) }} />
                    <td className="n">
                      <span className="tag" style={{ color: stageColors[f.stage] ?? T.mut, background: (stageColors[f.stage] ?? T.mut) + '22' }}>{f.stage}</span>
                    </td>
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
