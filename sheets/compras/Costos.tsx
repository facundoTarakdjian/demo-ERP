'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { pct, spp, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'compras')!
const SHEET = MOD.sheets.find(s => s.id === 'costos')!

export default function CostosSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, cl: clIdx } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const hasScope = z >= 0 || ch >= 0 || vend >= 0 || line >= 0
    const scopeNote = hasScope ? 'Índices de costo y precio a nivel consolidado; el filtro aplica al alcance de ventas' : ''
    const T = getT()
    const p = getPeriod(filters)
    const { CI, PI, LN, months, NM } = ds

    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    // Build cost/price index evolution per line
    const lineData = LN.map((name, li) => {
      const ciVals = ms.map(m => CI[li]?.[m] ?? 1)
      const piVals = ms.map(m => PI[li]?.[m] ?? 1)
      // Rate of change vs prior period
      const ciNow = CI[li]?.[p.b] ?? 1
      const piNow = PI[li]?.[p.b] ?? 1
      const ciPrev = CI[li]?.[p.pb] ?? 1
      const piPrev = PI[li]?.[p.pb] ?? 1
      const ciChg = ciPrev ? ciNow / ciPrev - 1 : 0
      const piChg = piPrev ? piNow / piPrev - 1 : 0
      const spread = piChg - ciChg
      return { name, li, ciVals, piVals, ciChg, piChg, spread }
    })

    const selLine = lineData[clIdx] ?? lineData[0]
    const find = `Seguimiento de índices de costo y precio de venta por línea. Línea seleccionada: ${selLine?.name ?? ''}.`

    const kpis = LN.map((name, li) => {
      const d = lineData[li]!
      return {
        label: name,
        value: spp(d.spread),
        delta: `Costo ${spp(d.ciChg)} · Precio ${spp(d.piChg)}`,
      }
    }).slice(0, 6)

    return { p, T, find, kpis, lineData, selLine, ms, months, NM, LC: LC(T), scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo, clIdx])

  const idxOption = useMemo((): ChartOption => {
    const { T, selLine, ms, months, NM } = computed
    if (!selLine) return {}
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? `${((v - 1) * 100).toFixed(1)}%` : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => `${((v - 1) * 100).toFixed(1)}%` }, splitLine: { lineStyle: { color: T.grid } } },
      series: [
        { name: 'Índice de costos', type: 'line', data: selLine.ciVals, symbol: 'none', lineStyle: { color: T.terra, width: 2.5 }, itemStyle: { color: T.terra } },
        { name: 'Índice de precios', type: 'line', data: selLine.piVals, symbol: 'none', lineStyle: { color: T.petrol, width: 2.5 }, itemStyle: { color: T.petrol } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const spreadOption = useMemo((): ChartOption => {
    const { T, lineData } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 100 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? spp(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => spp(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: lineData.map(l => l.name), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [{
        name: 'Spread precio-costo', type: 'bar', barWidth: '55%',
        data: lineData.map(l => ({ value: l.spread, itemStyle: { color: l.spread >= 0 ? T.petrol : T.wine, borderRadius: l.spread >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] } })),
        label: { show: true, position: (l: { dataIndex: number }) => (lineData[l.dataIndex]?.spread ?? 0) >= 0 ? 'right' : 'left', formatter: (q: { value: number }) => spp(q.value), color: T.ink, fontSize: 11 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, selLine, lineData, scopeNote } = computed

  const setCl = (v: number) => filters.set('cl', v)

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="row" style={{ marginBottom: 8 }}>
            <h3>Índice de costos vs precios</h3>
            <div className="tabs">
              {ds.LN.map((n2, i) => (
                <button key={i} type="button" className={filters.cl === i ? 'on' : ''} onClick={() => setCl(i)}>{n2}</button>
              ))}
            </div>
          </div>
          <p className="sub">{selLine?.name ?? ''} · variación % acumulada desde inicio del período</p>
          <div className="fig t"><div><Chart option={idxOption} /></div></div>
          <div className="legend">
            <span><i className="ln" style={{ background: T.terra }}></i>Índice costos</span>
            <span><i className="ln" style={{ background: T.petrol }}></i>Índice precios</span>
          </div>
        </section>
        <section className="card">
          <h3>Spread precio − costo</h3>
          <p className="sub">Variación de precios menos variación de costos</p>
          <div className="fig t"><div><Chart option={spreadOption} /></div></div>
        </section>
      </div>
    </>
  )
}
