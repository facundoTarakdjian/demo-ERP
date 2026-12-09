'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, computeMonthly, byMonth, sum } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { sg, pct, nf, mlab } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import { MODS, LN } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'ventas')!
const SHEET = MOD.sheets.find(s => s.id === 'estacionalidad')!

export default function EstacionalidadSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const MT = computeMonthly(ds, idx, rowIdx.RZ)
    const T = getT()
    const p = getPeriod(filters)
    const { RL } = rowIdx
    const { months, NM } = ds

    const LM = byMonth(ds, idx, i => RL[i], LN.length)

    const r6: { m: number; v: number }[] = []
    for (let m = 17; m <= p.b; m++) {
      r6.push({ m, v: sum(MT.N, m - 5, m) / sum(MT.N, m - 17, m - 12) - 1 })
    }

    // Seasonal indices per line (base 2024 and 2025)
    const si = LN.map((_, li) => {
      const a = new Array(12).fill(0)
      ;[0, 12].forEach(o => {
        const yr = sum(LM[li], o, o + 11) / 12
        for (let k = 0; k < 12; k++) a[k] += LM[li][o + k] / (yr || 1) / 2
      })
      return a as number[]
    })

    const peak = si
      .map((a, li) => ({ l: LN[li], amp: Math.max(...a) - Math.min(...a), mx: a.indexOf(Math.max(...a)) }))
      .sort((a, b) => b.amp - a.amp)

    const last = r6[r6.length - 1] ?? { v: 0 }
    const monthNames = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
    const peakSi = si[LN.indexOf(peak[0]?.l ?? LN[0])]
    const find = `La venta de los últimos seis meses crece <em>${sg(last.v)}</em> interanual. <em>${peak[0]?.l}</em> es la línea más estacional: su pico de ${monthNames[peak[0]?.mx ?? 0]} vende ${pct(Math.max(...(peakSi ?? [1])) - 1, 0)} más que un mes promedio.`

    // Heatmap data: LN × months
    const pm = months.slice(p.a, p.b + 1).map(m => m.mes)
    const hmData: [number, number, number][] = []
    LN.forEach((_, l) => {
      for (let m = p.a; m <= p.b; m++) {
        const v = LM[l][m - 12] ? LM[l][m] / LM[l][m - 12] - 1 : 0
        hmData.push([m - p.a, l, +v.toFixed(4)])
      }
    })

    return { p, T, find, si, r6, hmData, pm, peak, LC: LC(T), months, NM }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const hmOption = useMemo((): ChartOption => {
    const { T, hmData, pm } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      grid: { left: 6, right: 6, top: 6, bottom: 34, containLabel: true },
      tooltip: { ...tip(T), trigger: 'item', formatter: (q: { value: [number, number, number]; name?: string }) => `${LN[q.value[1]]} · ${pm[q.value[0]]}<br><b>${sg(q.value[2])}</b> vs año anterior` },
      xAxis: xc(T, pm),
      yAxis: ycat(T, LN),
      visualMap: {
        min: -0.25, max: 0.25, orient: 'horizontal', left: 'center', bottom: 0,
        itemHeight: 220, itemWidth: 10, text: ['+25%', '−25%'],
        textStyle: { color: T.mut, fontSize: 11 },
        inRange: { color: [T.wine, T.soft, T.petrol] },
      },
      series: [{
        type: 'heatmap', data: hmData,
        label: { show: true, formatter: (q: { value: [number, number, number] }) => sg(q.value[2], 0), fontSize: 11, color: T.ink },
        itemStyle: { borderColor: T.panel, borderWidth: 3, borderRadius: 6 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const r6Option = useMemo((): ChartOption => {
    const { T, r6, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? sg(v) : String(v) },
      xAxis: xc(T, r6.map(x => mlab(months, NM, x.m)), { boundaryGap: false }),
      yAxis: yv(T, (v: number) => sg(v)),
      series: [{
        type: 'line', data: r6.map(x => x.v), smooth: true, symbol: 'none',
        lineStyle: { color: T.terra, width: 2.8 },
        areaStyle: { color: T.terra + '1c' },
        markLine: { silent: true, symbol: 'none', data: [{ yAxis: 0 }], lineStyle: { color: T.ink }, label: { show: false } },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const siOption = useMemo((): ChartOption => {
    const { T, si, peak, LC } = computed
    const peakLi = LN.indexOf(peak[0]?.l ?? LN[0])
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? nf(2).format(v) : String(v) },
      xAxis: xc(T, ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']),
      yAxis: yv(T, (v: number) => nf(1).format(v), { scale: true }),
      series: si.map((a, li) => ({
        name: LN[li], type: 'line' as const, data: a, smooth: true, symbol: 'none',
        lineStyle: { color: LC[li], width: li === peakLi ? 3.2 : 1.8 },
      })),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { T, find, LC: lc } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Variación contra el año anterior por línea y mes</h3>
          <p className="sub">Cada celda compara el mes con el mismo mes del año anterior</p>
          <div className="fig s"><div><Chart option={hmOption} /></div></div>
        </section>
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Crecimiento móvil de seis meses</h3>
          <p className="sub">Últimos seis meses contra los mismos seis del año anterior</p>
          <div className="fig t"><div><Chart option={r6Option} /></div></div>
        </section>
        <section className="card">
          <h3>Índice estacional por línea</h3>
          <p className="sub">Venta de cada mes contra un mes promedio (1 = promedio), base 2024 y 2025</p>
          <div className="fig t"><div><Chart option={siOption} /></div></div>
          <div className="legend">
            {LN.map((l, i) => <span key={i}><i className="ln" style={{ background: lc[i] }}></i>{l}</span>)}
          </div>
        </section>
      </div>
    </>
  )
}
