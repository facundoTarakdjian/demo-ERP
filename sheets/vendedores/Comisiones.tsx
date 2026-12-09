'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group } from '@/lib/models/aggregations'
import { getT } from '@/lib/palette'
import { usd, pct, chip, esc } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'vendedores')!
const SHEET = MOD.sheets.find(s => s.id === 'comisiones')!

// Commission rate by skill level (simulated)
const COMM_BASE = 0.032

export default function ComisionesSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RV } = rowIdx
    const { VEND } = ds

    const vends = group(ds, idx, RZ, i => RV[i], false, filters).sort((a, b) => b.n - a.n)

    const rows = VEND.map((v, vi) => {
      const vg = vends.find(x => x.k === vi)
      if (!vg) return null
      // Commission = base rate * (1 + bonus if above target) * sales
      const rate = COMM_BASE * (1 + (v.skill || 0) * 0.002)
      const atBonus = isFinite(vg.at) && vg.at > 1 ? (vg.at - 1) * 0.5 : 0
      const effRate = rate * (1 + atBonus)
      const comm = vg.n * effRate
      return { v, vi, n: vg.n, at: vg.at, rate, effRate, comm, mg: vg.mg }
    }).filter(Boolean) as { v: (typeof ds.VEND)[0]; vi: number; n: number; at: number; rate: number; effRate: number; comm: number; mg: number }[]

    const totComm = rows.reduce((s, r) => s + r.comm, 0)
    const totN = rows.reduce((s, r) => s + r.n, 0)
    const find = `Comisiones estimadas: ${usd(totComm)} (${pct(totComm / (totN || 1))} de ventas). Período ${p.lab}.`

    const kpis = [
      { label: 'Total comisiones', value: usd(totComm), delta: pct(totComm / (totN || 1)) + ' de ventas' },
      { label: 'Promedio por vendedor', value: usd(totComm / (rows.length || 1)), delta: '' },
      { label: 'Mayor comisión', value: rows.length ? usd(rows.reduce((mx, r) => r.comm > mx.comm ? r : mx).comm) : '–', delta: rows.length ? rows.reduce((mx, r) => r.comm > mx.comm ? r : mx).v.n : '' },
      { label: 'Tasa efectiva promedio', value: pct(rows.reduce((s, r) => s + r.effRate * r.n, 0) / (totN || 1)), delta: '' },
    ]

    return { p, T, find, kpis, rows, totComm, totN }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const commOption = useMemo((): ChartOption => {
    const { T, rows } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, rows.map(r => r.v.n)),
      yAxis: yv(T),
      series: [{
        type: 'bar', barWidth: '55%',
        data: rows.map(r => ({ value: r.comm, itemStyle: { color: T.wine, borderRadius: [4, 4, 0, 0] } })),
        label: { show: true, position: 'top', formatter: (q: { value: number }) => usd(q.value), color: T.ink, fontSize: 11 },
      }],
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
          <h3>Comisiones por vendedor</h3>
          <p className="sub">Estimación basada en ventas y cumplimiento</p>
          <div className="fig t"><div><Chart option={commOption} /></div></div>
        </section>
        <section className="card">
          <h3>Liquidación estimada</h3>
          <p className="sub">{p.lab}</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Vendedor</th>
                  <th className="n">Ventas</th>
                  <th className="n">Cumpl.</th>
                  <th className="n">Tasa base</th>
                  <th className="n">Tasa efectiva</th>
                  <th className="n">Comisión</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.v.n}</td>
                    <td className="n">{usd(r.n)}</td>
                    <td className={`n ${isFinite(r.at) && r.at >= 1 ? 't-up' : 't-dn'}`}>{isFinite(r.at) ? pct(r.at, 0) : '–'}</td>
                    <td className="n">{pct(r.rate)}</td>
                    <td className="n">{pct(r.effRate)}</td>
                    <td className="n"><b>{usd(r.comm)}</b></td>
                  </tr>
                ))}
                <tr>
                  <td><b>Total</b></td>
                  <td className="n"><b>{usd(rows.reduce((s, r) => s + r.n, 0))}</b></td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td className="n"><b>{usd(rows.reduce((s, r) => s + r.comm, 0))}</b></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}
