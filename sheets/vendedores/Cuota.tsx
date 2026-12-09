'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, byMonth } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'vendedores')!
const SHEET = MOD.sheets.find(s => s.id === 'cuota')!

export default function CuotaSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RV } = rowIdx
    const { VEND, months, NM } = ds

    const VM = byMonth(ds, idx, i => RV[i], VEND.length)
    const vends = group(ds, idx, RZ, i => RV[i], false, filters)

    // Estimate monthly quota (budget) per vendor: use prev year * 1.1 / NV
    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    // Build quota as 110% of prior year same month per vendor
    const quota = VEND.map((_, vi) => ms.map(m => {
      const prev = VM[vi][m - 12] || 0
      return prev * 1.1
    }))

    const rows = VEND.map((v, vi) => {
      const real = ms.reduce((s, m) => s + VM[vi][m], 0)
      const bud = ms.reduce((s, m) => s + (quota[vi][ms.indexOf(m)] || 0), 0)
      const at = bud ? real / bud : NaN
      return { v, vi, real, bud, at }
    }).filter(r => r.real > 0).sort((a, b) => b.real - a.real)

    const best = rows.reduce((mx, r) => r.at > mx.at ? r : mx, rows[0] || { at: 0, v: { n: '' } })
    const find = `${rows.length} vendedores con ventas. Mejor cumplimiento de cuota: ${best.v.n} (${pct(best.at, 0)}).`

    const kpis = rows.slice(0, 4).map(r => ({
      label: r.v.n,
      value: usd(r.real),
      delta: chip(r.at - 1) + ' cuota',
    }))

    return { p, T, find, kpis, rows, VM, ms, quota, months, NM, LC: LC(T), VEND }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const cumplOption = useMemo((): ChartOption => {
    const { T, rows } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: xc(T, rows.map(r => r.v.n)),
      yAxis: yv(T, (v) => pct(v), { min: 0.5, max: 1.5 }),
      series: [{
        type: 'bar', barWidth: '55%',
        data: rows.map(r => ({ value: r.at, itemStyle: { color: r.at >= 1 ? T.wine : T.terra, borderRadius: [4, 4, 0, 0] } })),
        label: { show: true, position: 'top', formatter: (q: { value: number }) => pct(q.value, 0), color: T.ink, fontSize: 11 },
        markLine: { silent: true, symbol: 'none', data: [{ yAxis: 1 }], lineStyle: { color: T.ink }, label: { show: false } },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const trendOption = useMemo((): ChartOption => {
    const { T, VM, ms, months, NM, LC: lc, VEND } = computed
    const top3 = VEND.slice(0, 3)
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: top3.map((v, vi) => ({
        name: v.n, type: 'line', data: ms.map(m => VM[vi][m] || 0),
        symbol: 'none', lineStyle: { color: lc[vi % lc.length], width: 2 }, itemStyle: { color: lc[vi % lc.length] },
      })),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, rows } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Cumplimiento de cuota</h3>
          <p className="sub">{p.lab}</p>
          <div className="fig t"><div><Chart option={cumplOption} /></div></div>
        </section>
        <section className="card">
          <h3>Evolución de ventas</h3>
          <p className="sub">Top 3 vendedores mes a mes</p>
          <div className="fig t"><div><Chart option={trendOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Cuota mes a mes</h3>
          <p className="sub">Real vs cuota estimada</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Vendedor</th>
                  <th className="n">Ventas {p.lab}</th>
                  <th className="n">Cuota</th>
                  <th className="n">Cumplimiento</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.v.n}</td>
                    <td className="n">{usd(r.real)}</td>
                    <td className="n">{usd(r.bud)}</td>
                    <td className={`n ${r.at >= 1 ? 't-up' : 't-dn'}`}><b>{isFinite(r.at) ? pct(r.at, 0) : '–'}</b></td>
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
