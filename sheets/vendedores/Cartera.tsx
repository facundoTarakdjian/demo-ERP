'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group } from '@/lib/models/aggregations'
import { computeCliModel } from '@/lib/models/clients'
import { getT } from '@/lib/palette'
import { usd, pct, num, chip, esc } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'vendedores')!
const SHEET = MOD.sheets.find(s => s.id === 'cartera')!

export default function CarteraVendedoresSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RV } = rowIdx
    const { VEND, CL } = ds

    const model = computeCliModel(ds, filters)
    const vends = group(ds, idx, RZ, i => RV[i], true, filters).sort((a, b) => b.n - a.n)

    // For each vendor: breakdown by est
    const rows = VEND.map((v, vi) => {
      const vCli = model.filter(o => o.c.v === vi)
      const activos = vCli.filter(o => o.est === 'Activo' || o.est === 'Nuevo').length
      const enRiesgo = vCli.filter(o => o.est === 'En riesgo').length
      const perdidos = vCli.filter(o => o.est === 'Perdido').length
      const alertas = vCli.filter(o => o.sev > 0).length
      const vg = vends.find(x => x.k === vi)
      return { v, vi, activos, enRiesgo, perdidos, alertas, total: vCli.length, n: vg?.n ?? 0, mg: vg?.mg ?? 0 }
    }).filter(r => r.total > 0).sort((a, b) => b.n - a.n)

    const totCli = rows.reduce((s, r) => s + r.total, 0)
    const totAlerts = rows.reduce((s, r) => s + r.alertas, 0)
    const find = `${totCli} clientes en cartera. ${totAlerts} con alertas activas.`

    const kpis = rows.slice(0, 4).map(r => ({
      label: r.v.n,
      value: `${r.activos} activos`,
      delta: `${r.enRiesgo} en riesgo · ${r.alertas} alertas`,
    }))

    return { p, T, find, kpis, rows }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const healthOption = useMemo((): ChartOption => {
    const { T, rows } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis' },
      xAxis: xc(T, rows.map(r => r.v.n)),
      yAxis: { type: 'value', axisLabel: { color: T.mut }, splitLine: { lineStyle: { color: T.grid } } },
      series: [
        { name: 'Activos', type: 'bar', stack: 'est', data: rows.map(r => r.activos), itemStyle: { color: T.petrol } },
        { name: 'En riesgo', type: 'bar', stack: 'est', data: rows.map(r => r.enRiesgo), itemStyle: { color: T.sand } },
        { name: 'Perdidos', type: 'bar', stack: 'est', data: rows.map(r => r.perdidos), itemStyle: { color: T.wine } },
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
          <h3>Salud de cartera por vendedor</h3>
          <p className="sub">Distribución de clientes por estado</p>
          <div className="fig t"><div><Chart option={healthOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Activos</span>
            <span><i style={{ background: T.sand }}></i>En riesgo</span>
            <span><i style={{ background: T.wine }}></i>Perdidos</span>
          </div>
        </section>
        <section className="card">
          <h3>Detalle por vendedor</h3>
          <p className="sub">Clientes y alertas</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Vendedor</th>
                  <th className="n">Total</th>
                  <th className="n">Activos</th>
                  <th className="n">En riesgo</th>
                  <th className="n">Perdidos</th>
                  <th className="n">Alertas</th>
                  <th className="n">Ventas</th>
                  <th className="n">Margen</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td><b>{r.v.n}</b></td>
                    <td className="n">{r.total}</td>
                    <td className="n">{r.activos}</td>
                    <td className={`n ${r.enRiesgo > 0 ? 't-dn' : ''}`}>{r.enRiesgo}</td>
                    <td className={`n ${r.perdidos > 0 ? 't-dn' : ''}`}>{r.perdidos}</td>
                    <td className={`n ${r.alertas > 0 ? 't-dn' : ''}`}>{r.alertas}</td>
                    <td className="n">{usd(r.n)}</td>
                    <td className="n">{pct(r.mg)}</td>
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
