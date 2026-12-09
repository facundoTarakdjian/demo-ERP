'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group } from '@/lib/models/aggregations'
import { getT } from '@/lib/palette'
import { usd, pct, chip, spp, esc } from '@/lib/format'
import { tip, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'vendedores')!
const SHEET = MOD.sheets.find(s => s.id === 'precios')!

const TOPE = [0.14, 0.11, 0.15, 0.10, 0.10]

export default function PreciosSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RV, RC } = rowIdx
    const { VEND, CL, facts: F } = ds

    const vends = group(ds, idx, RZ, i => RV[i], false, filters).sort((a, b) => b.n - a.n)

    // Per vendor: discount distribution
    const rows = VEND.map((v, vi) => {
      const vg = vends.find(x => x.k === vi)
      if (!vg) return null
      // Find clients with exceptions per this vendor
      const vIdx = idx.filter(i => RV[i] === vi)
      const vCls = group(ds, vIdx, RZ, i => F.C[i], false, filters)
      const exceptions = vCls.filter(c => {
        const cli = CL[c.k]
        if (!cli) return false
        return c.ds > (TOPE[cli.ch] ?? 0.14)
      })
      return {
        v, vi, ds: vg.ds, mg: vg.mg, n: vg.n,
        exceptions: exceptions.length,
        maxDs: exceptions.length ? Math.max(...exceptions.map(c => c.ds)) : vg.ds,
      }
    }).filter(Boolean) as { v: (typeof ds.VEND)[0]; vi: number; ds: number; mg: number; n: number; exceptions: number; maxDs: number }[]

    const totExc = rows.reduce((s, r) => s + r.exceptions, 0)
    const avgDs = vends.reduce((s, v) => s + v.ds * v.n, 0) / (vends.reduce((s, v) => s + v.n, 0) || 1)
    const find = `${totExc} excepciones a la política de descuentos entre todos los vendedores. Descuento promedio ${pct(avgDs)}.`

    const kpis = [
      { label: 'Descuento promedio', value: pct(avgDs), delta: '' },
      { label: 'Excepciones totales', value: String(totExc), delta: 'vs política' },
      { label: 'Vendedor con más excepciones', value: rows.length ? String(rows.reduce((mx, r) => r.exceptions > mx.exceptions ? r : mx).exceptions) : '–', delta: rows.length ? rows.reduce((mx, r) => r.exceptions > mx.exceptions ? r : mx).v.n : '' },
    ]

    return { p, T, find, kpis, rows, avgDs }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const dsOption = useMemo((): ChartOption => {
    const { T, rows } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: { type: 'category', data: rows.map(r => r.v.n), axisLabel: { color: T.mut, fontSize: 11 }, axisLine: { lineStyle: { color: T.line } }, axisTick: { show: false } },
      yAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } } },
      series: [
        { name: 'Descuento promedio', type: 'bar', barWidth: '45%', data: rows.map(r => ({ value: r.ds, itemStyle: { color: T.wine, borderRadius: [4, 4, 0, 0] } })), label: { show: true, position: 'top', formatter: (q: { value: number }) => pct(q.value), color: T.ink, fontSize: 10 } },
        { name: 'Margen bruto', type: 'line', data: rows.map(r => r.mg), symbol: 'circle', symbolSize: 6, lineStyle: { color: T.petrol, width: 2 }, itemStyle: { color: T.petrol }, yAxisIndex: 0 },
      ],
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
          <h3>Descuento y margen por vendedor</h3>
          <p className="sub">{p.lab}</p>
          <div className="fig t"><div><Chart option={dsOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.wine }}></i>Descuento</span>
            <span><i className="ln" style={{ background: T.petrol }}></i>Margen</span>
          </div>
        </section>
        <section className="card">
          <h3>Disciplina de precios</h3>
          <p className="sub">Descuento promedio y excepciones</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Vendedor</th>
                  <th className="n">Ventas</th>
                  <th className="n">Dscto. prom.</th>
                  <th className="n">Margen</th>
                  <th className="n">Excepciones</th>
                  <th className="n">Dscto. máx.</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.v.n}</td>
                    <td className="n">{usd(r.n)}</td>
                    <td className="n">{pct(r.ds)}</td>
                    <td className="n">{pct(r.mg)}</td>
                    <td className={`n ${r.exceptions > 0 ? 't-dn' : ''}`}>{r.exceptions}</td>
                    <td className={`n ${r.maxDs > 0.15 ? 't-dn' : ''}`}>{pct(r.maxDs)}</td>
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
