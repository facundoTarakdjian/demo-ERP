'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { computeUC, ZONE_TO_BRANCH } from '@/lib/models/finance'
import { computeStock } from '@/lib/models/stock'
import { getT } from '@/lib/palette'
import { usd, pct, num, esc } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, BR } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'stock')!
const SHEET = MOD.sheets.find(s => s.id === 'quiebres')!

function addDays(d: Date, n: number): Date {
  const r = new Date(d); r.setDate(r.getDate() + Math.round(n)); return r
}

function fdate(d: Date | null): string {
  if (!d || isNaN(d.getTime())) return '–'
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function QuiebresSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const UC = computeUC(ds)
    const rawSTK = computeStock(ds, UC)
    const branch = z >= 0 ? ZONE_TO_BRANCH[z] : -1
    const STK = z >= 0 ? rawSTK.map(x => {
      const uf = x.sbr[branch] ?? 0
      const df = x.br[branch] ?? 0
      return { ...x, units: Math.round(x.units * uf), daily: x.daily * df, val: x.val * uf, k12: x.k12 * df }
    }) : rawSTK
    const noteStock = z >= 0 ? `Stock del ${BR[ZONE_TO_BRANCH[z]]}` : 'Stock consolidado de los 4 centros de distribución'
    const T = getT()
    const p = getPeriod(filters)
    const { FAM } = ds

    // Quiebres actuales
    const actuals = STK.filter(x => x.st === 0)
    // Proyectados (st=1 o cover < 30d)
    const projected = STK.filter(x => x.st === 1 || (x.st === 2 && isFinite(x.cover) && x.cover < 30))

    const totVentas3 = STK.reduce((s, x) => s + x.m3, 0)
    const quiebreImpact = actuals.reduce((s, x) => s + x.m3, 0)
    const riskImpact = projected.reduce((s, x) => s + x.m3 * Math.max(0, 1 - x.cover / 30), 0)

    // By family
    const famQ = FAM.map((f, fi) => {
      const items = actuals.filter(x => x.p.f === fi)
      const risk = projected.filter(x => x.p.f === fi)
      return { name: f.n, fi, actual: items.length, risk: risk.length, impact: items.reduce((s, x) => s + x.m3, 0) }
    }).filter(r => r.actual + r.risk > 0).sort((a, b) => b.actual + b.risk - (a.actual + a.risk))

    const find = `${actuals.length} quiebres activos (impacto ${usd(quiebreImpact)}/mes). ${projected.length} proyectados en 30 días.`

    const kpis = [
      { label: 'Quiebres activos', value: String(actuals.length), delta: `${usd(quiebreImpact)}/mes impacto` },
      { label: 'Proyectados (30 días)', value: String(projected.length), delta: `${usd(riskImpact)}/mes en riesgo` },
      { label: 'Familias afectadas', value: String(famQ.filter(f => f.actual > 0).length), delta: `de ${FAM.length}` },
      { label: 'Cobertura promedio', value: `${num(Math.round(STK.filter(x => isFinite(x.cover) && x.st < 4).reduce((s, x) => s + x.cover, 0) / (STK.filter(x => isFinite(x.cover) && x.st < 4).length || 1)))}d`, delta: '' },
    ]

    // Timeline: when each at-risk item runs out
    const timeline: { date: Date; count: number }[] = []
    const today = p.end
    for (let d2 = 0; d2 < 60; d2++) {
      const dt = addDays(today, d2)
      const count = STK.filter(x => x.qDate && x.qDate <= dt && x.qDate > today).length
      if (count > 0) timeline.push({ date: dt, count })
    }

    return { p, T, find, kpis, actuals, projected, famQ, timeline, noteStock }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const famOption = useMemo((): ChartOption => {
    const { T, famQ } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 130 },
      tooltip: { ...tip(T), trigger: 'axis' },
      xAxis: { type: 'value', axisLabel: { color: T.mut }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: famQ.map(f => f.name), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [
        { name: 'Quiebre actual', type: 'bar', stack: 'q', data: famQ.map(f => f.actual), itemStyle: { color: T.wine }, barWidth: '55%' },
        { name: 'En riesgo', type: 'bar', stack: 'q', data: famQ.map(f => f.risk), itemStyle: { color: T.terra + 'aa' }, barWidth: '55%' },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, actuals, projected, noteStock } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={noteStock} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Quiebres y riesgo por familia</h3>
          <p className="sub">Actual y proyectado</p>
          <div className="fig t"><div><Chart option={famOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.wine }}></i>Quiebre actual</span>
            <span><i style={{ background: T.terra }}></i>En riesgo</span>
          </div>
        </section>
        <section className="card">
          <h3>SKUs en quiebre</h3>
          <p className="sub">{actuals.length} sin stock</p>
          <div className="tw" style={{ maxHeight: 400 }}>
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th className="n">Venta 3m</th>
                  <th className="n">Lead time</th>
                  <th className="n">Sugerido</th>
                </tr>
              </thead>
              <tbody>
                {actuals.slice(0, 20).map((x, i) => (
                  <tr key={i}>
                    <td>
                      <span className="nm">{esc(x.p.n)}</span>
                      <span className="mt">{x.p.code}</span>
                    </td>
                    <td className="n">{usd(x.m3)}</td>
                    <td className="n">{num(x.lead)}d</td>
                    <td className="n"><b>{num(x.sug)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {projected.length > 0 && (
        <div className="grid" style={{ marginBottom: 16 }}>
          <section className="card">
            <h3>Quiebres proyectados (30 días)</h3>
            <p className="sub">{projected.length} SKUs en riesgo</p>
            <div className="tw" style={{ maxHeight: 400 }}>
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th className="n">Cobertura</th>
                    <th className="n">Se acaba</th>
                    <th className="n">Lead time</th>
                    <th className="n">Recomendación</th>
                  </tr>
                </thead>
                <tbody>
                  {projected.slice(0, 25).map((x, i) => (
                    <tr key={i}>
                      <td>{esc(x.p.n)}</td>
                      <td className="n">{isFinite(x.cover) ? `${num(Math.round(x.cover))}d` : '∞'}</td>
                      <td className="n">{fdate(x.qDate)}</td>
                      <td className="n">{num(x.lead)}d</td>
                      <td className="n"><small>{x.rs}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
