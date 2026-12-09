'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { buildRowIndexes, getFilteredIndex, computeMonthly, byMonth, sum } from '@/lib/models/aggregations'
import { forecast } from '@/lib/models/forecast'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, sg, ax, nf, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, LN } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'ventas')!
const SHEET = MOD.sheets.find(s => s.id === 'pronostico')!

export default function PronosticoSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const MT = computeMonthly(ds, idx, rowIdx.RZ)
    const T = getT()
    const { RL } = rowIdx
    const { months, NM } = ds

    const up = 34, H = 12
    const fc = forecast(MT.N, up, H)
    const bt = forecast(MT.N, 28, 6)

    const mape = bt.reduce((s, f) => s + Math.abs(MT.N[f.m] - f.v) / (MT.N[f.m] || 1), 0) / bt.length

    const LM = byMonth(ds, idx, i => RL[i], LN.length)
    const lf = LN.map((_, li) => forecast(LM[li], up, 6))

    const next6 = fc.slice(0, 6).reduce((s, f) => s + f.v, 0)
    const total12 = fc.reduce((s, f) => s + f.v, 0)
    const prev12 = sum(MT.N, 23, 34)

    const find = `Para los próximos seis meses el modelo espera <em>${usd(next6)}</em> de ventas, ${sg(next6 / sum(MT.N, 23, 28) - 1)} contra el mismo semestre anterior. En los últimos seis meses el modelo se equivocó en promedio un <em>${pct(mape)}</em> por mes.`

    const kpis = [
      { label: 'Próximo mes', value: usd(fc[0]?.v ?? 0), delta: `<span>${mlab(months, NM, fc[0]?.m ?? 0)} · rango ${ax(fc[0]?.lo ?? 0)} a ${ax(fc[0]?.hi ?? 0)}</span>` },
      { label: 'Próximos 6 meses', value: usd(next6), delta: chip(next6 / sum(MT.N, 23, 28) - 1) + ' interanual' },
      { label: 'Próximos 12 meses', value: usd(total12), delta: chip(total12 / prev12 - 1) + ' vs últimos 12' },
      { label: 'Error medio del modelo', value: pct(mape), delta: '<span>prueba de 6 meses (MAPE)</span>' },
      { label: 'Precisión', value: pct(1 - mape), delta: '<span>1 − error medio</span>' },
      { label: 'Método', value: 'Ensamble', delta: '<span>tendencia × estacionalidad + año anterior</span>' },
    ]

    // Forecast chart data
    const ms: number[] = []
    for (let m = 0; m <= up + H; m++) ms.push(m)
    const real = ms.map(m => m <= up ? MT.N[m] : null)
    const fLine = ms.map(m => { const x = fc.find(ff => ff.m === m); return m === up ? MT.N[up] : x ? x.v : null })
    const lo = ms.map(m => { const x = fc.find(ff => ff.m === m); return x ? x.lo : null })
    const band = ms.map(m => { const x = fc.find(ff => ff.m === m); return x ? x.hi - x.lo : null })

    return { T, find, kpis, fc, bt, lf, mape, ms, real, fLine, lo, band, MT, months, NM, LC: LC(T) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const fcOption = useMemo((): ChartOption => {
    const { T, ms, real, fLine, lo, band, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m)), { boundaryGap: false }),
      yAxis: yv(T),
      series: [
        { name: 'lo', type: 'line', data: lo, stack: 'b', symbol: 'none', lineStyle: { opacity: 0 }, tooltip: { show: false } },
        { name: 'Rango', type: 'line', data: band, stack: 'b', symbol: 'none', lineStyle: { opacity: 0 }, areaStyle: { color: T.terra + '2e' }, tooltip: { show: false } },
        { name: 'Real', type: 'line', data: real, smooth: true, symbol: 'none', lineStyle: { color: T.petrol, width: 2.6 } },
        { name: 'Pronóstico', type: 'line', data: fLine, smooth: true, symbol: 'circle', symbolSize: 5, lineStyle: { color: T.terra, width: 2.6, type: [6, 4] }, itemStyle: { color: T.terra } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const btOption = useMemo((): ChartOption => {
    const { T, bt, MT, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, bt.map(x => mlab(months, NM, x.m))),
      yAxis: yv(T),
      series: [
        { name: 'Real', type: 'bar', data: bt.map(x => MT.N[x.m]), itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] }, barWidth: '50%' },
        {
          name: 'Pronosticado en mayo', type: 'line', data: bt.map(x => x.v),
          symbol: 'circle', symbolSize: 7, lineStyle: { color: T.sand, width: 2.5 }, itemStyle: { color: T.sand },
          label: { show: true, position: 'top', formatter: (q: { value: number; dataIndex: number }) => sg(q.value / (MT.N[bt[q.dataIndex].m] || 1) - 1, 0), color: T.mut, fontSize: 10 },
        },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { T, find, kpis, lf, fc } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Ventas reales y pronóstico a 12 meses</h3>
          <p className="sub">Banda: rango probable al 80%</p>
          <div className="fig t"><div><Chart option={fcOption} /></div></div>
          <div className="legend">
            <span><i className="ln" style={{ background: T.petrol }}></i>Real</span>
            <span><i className="ln" style={{ background: T.terra }}></i>Pronóstico</span>
            <span><i style={{ background: T.terra + '44' }}></i>Rango probable</span>
          </div>
        </section>
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Prueba del modelo</h3>
          <p className="sub">Pronóstico hecho con datos hasta mayo 2026 contra lo que pasó después</p>
          <div className="fig t"><div><Chart option={btOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Real</span>
            <span><i className="ln" style={{ background: T.sand }}></i>Pronosticado en mayo</span>
          </div>
        </section>
        <section className="card">
          <h3>Pronóstico por línea, próximos seis meses</h3>
          <p className="sub">En dólares; variación contra los mismos meses del año anterior</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Línea</th>
                  {lf[0]?.map((f, j) => (
                    <th key={j} className="n">{computed.months[f.m]?.lab?.split(' ')[0] ?? ('M' + f.m)}</th>
                  ))}
                  <th className="n">Total</th>
                  <th className="n">Var.</th>
                </tr>
              </thead>
              <tbody>
                {LN.map((l, li) => {
                  const lineFc = lf[li] ?? []
                  const total = lineFc.reduce((s, f) => s + f.v, 0)
                  const prevTotal = lineFc.reduce((s, f) => s + (computed.MT.N[f.m - 12] || 0), 0)
                  return (
                    <tr key={li}>
                      <td><b>{l}</b></td>
                      {lineFc.map((f, j) => <td key={j} className="n">{ax(f.v)}</td>)}
                      <td className="n"><b>{usd(total)}</b></td>
                      <td className="n" dangerouslySetInnerHTML={{ __html: chip(total / (prevTotal || 1) - 1) }} />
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
