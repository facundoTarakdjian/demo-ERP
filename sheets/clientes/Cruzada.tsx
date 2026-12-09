'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { computeFamSpend, computeCross } from '@/lib/models/clients'
import { getT, heat } from '@/lib/palette'
import { usd, pct, num, esc } from '@/lib/format'
import { tip, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'clientes')!
const SHEET = MOD.sheets.find(s => s.id === 'cruzada')!

export default function CruzadaSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, cxF } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { CL, FAM } = ds

    const famSpend = computeFamSpend(ds, idx, rowIdx.RF, filters)
    const cross = computeCross(ds, famSpend)

    const topOpps = cross.opps.slice(0, 40)
    const totalPot = topOpps.reduce((s, o) => s + o.pot, 0)

    const find = `${cross.opps.length} oportunidades de venta cruzada detectadas. Potencial: ${usd(totalPot)}/mes.`

    const kpis = [
      { label: 'Oportunidades detectadas', value: String(cross.opps.length), delta: '' },
      { label: 'Potencial mensual', value: usd(totalPot), delta: '' },
      { label: 'Clientes con oportunidad', value: String(new Set(cross.opps.map(o => o.c)).size), delta: '' },
      { label: 'Familias en cross-sell', value: String(new Set(cross.opps.map(o => o.f)).size), delta: `de ${FAM.length}` },
    ]

    // Matrix for heatmap: FAM x FAM co-purchase rate
    const matData: [number, number, number][] = []
    FAM.forEach((_, fi) => {
      FAM.forEach((_, fj) => {
        matData.push([fi, fj, cross.pc[fi]?.[fj] ?? 0])
      })
    })

    return { p, T, find, kpis, cross, topOpps, famSpend, matData, CL, FAM }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, cxF])

  const heatOption = useMemo((): ChartOption => {
    const { T, matData, FAM } = computed
    const famNames = FAM.map(f => f.n)
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      tooltip: { ...tip(T), trigger: 'item', formatter: (q: { value: [number, number, number] }) => `${famNames[q.value[0]]} → ${famNames[q.value[1]]}<br>Co-compra: ${pct(q.value[2])}` },
      xAxis: { type: 'category', data: famNames, axisLabel: { color: T.ink, rotate: 30, fontSize: 10 }, axisTick: { show: false }, axisLine: { lineStyle: { color: T.line } } },
      yAxis: { type: 'category', data: famNames, axisLabel: { color: T.ink, fontSize: 10 }, axisTick: { show: false }, axisLine: { show: false } },
      visualMap: { min: 0, max: 1, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 10, itemHeight: 180, text: ['100%', '0%'], textStyle: { color: T.mut, fontSize: 10 }, inRange: { color: [T.panel, T.petrol] } },
      series: [{
        type: 'heatmap',
        data: matData,
        itemStyle: { borderRadius: 2 },
        label: { show: false },
      }],
      grid: { left: 6, right: 14, top: 20, bottom: 60, containLabel: true },
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, topOpps, CL, FAM } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Matriz de co-compra</h3>
          <p className="sub">Frecuencia con que se compran pares de familias</p>
          <div className="fig xl"><div><Chart option={heatOption} style={{ height: '440px' }} /></div></div>
        </section>
        <section className="card">
          <h3>Top oportunidades</h3>
          <p className="sub">Ordenadas por potencial de venta</p>
          <div className="tw" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Familia sugerida</th>
                  <th className="n">Score</th>
                  <th className="n">Potencial/mes</th>
                  <th className="n">Vía</th>
                </tr>
              </thead>
              <tbody>
                {topOpps.slice(0, 25).map((o, i) => {
                  const cl = CL[o.c]
                  const fam = FAM[o.f]
                  const via = FAM[o.via]
                  return (
                    <tr key={i}>
                      <td>
                        <span className="clink" data-cli={String(o.c)} style={{ cursor: 'pointer', fontWeight: 600 }}>{esc(cl?.n ?? '')}</span>
                      </td>
                      <td className="n">{fam?.n ?? '–'}</td>
                      <td className="n">{pct(o.sc)}</td>
                      <td className="n">{usd(o.pot)}</td>
                      <td className="n"><small>{via?.n ?? '–'}</small></td>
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
