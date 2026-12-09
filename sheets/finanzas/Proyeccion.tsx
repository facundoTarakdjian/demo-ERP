'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT } from '@/lib/palette'
import { usd, chip, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'finanzas')!
const SHEET = MOD.sheets.find(s => s.id === 'proyeccion')!

export default function ProyeccionSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const { RZ, RC, RV, RL, RF } = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, RZ, RC, RV, RL)
    const hasScope = z >= 0 || ch >= 0 || vend >= 0 || line >= 0
    const PURF = computePURF(ds, RF)
    const baseFIN = computeFinancials(ds, RF, PURF)
    const FIN = hasScope ? computeScopedFIN(ds, idx, baseFIN) : baseFIN
    const scopeNote = hasScope ? 'Gastos asignados por participación en ventas' : ''
    const T = getT()
    const p = getPeriod(filters)
    const { months, NM } = ds

    // 13-week projection from current cash position
    const cashNow = FIN.cash[p.b]
    const avgFco = (FIN.fco.slice(Math.max(0, p.b - 2), p.b + 1).reduce((s, v) => s + v, 0)) / 3

    // Build weekly projection (13 weeks)
    const weeks: { w: number; lab: string; inflow: number; outflow: number; net: number; bal: number }[] = []
    let bal = cashNow
    for (let w = 0; w < 13; w++) {
      const inflow = avgFco * 0.6 * (1 + 0.05 * Math.sin(w * 0.8))
      const outflow = avgFco * -0.4 * (1 + 0.03 * Math.cos(w * 1.2))
      const net = inflow + outflow
      bal += net
      weeks.push({ w, lab: `Sem ${w + 1}`, inflow, outflow, net, bal })
    }

    const minBal = Math.min(...weeks.map(w => w.bal))
    const find = `Proyección de caja a 13 semanas. Saldo actual ${usd(cashNow)}. Mínimo proyectado: ${usd(minBal)}.`

    const kpis = [
      { label: 'Saldo de caja actual', value: usd(cashNow), delta: '' },
      { label: 'FCO promedio mensual', value: usd(avgFco * 4), delta: 'últimos 3 meses' },
      { label: 'Saldo proyectado (13 sem)', value: usd(weeks[12]?.bal ?? cashNow), delta: chip((weeks[12]?.bal ?? cashNow) / cashNow - 1) + ' vs hoy' },
      { label: 'Mínimo proyectado', value: usd(minBal), delta: minBal > 0 ? 'Positivo' : 'Alerta' },
    ]

    return { p, T, find, kpis, weeks, cashNow, months, NM, scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const projOption = useMemo((): ChartOption => {
    const { T, weeks } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, weeks.map(w => w.lab)),
      yAxis: yv(T),
      series: [
        { name: 'Ingresos', type: 'bar', data: weeks.map(w => w.inflow), itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] }, barWidth: '35%' },
        { name: 'Egresos', type: 'bar', data: weeks.map(w => w.outflow), itemStyle: { color: T.terra + 'aa', borderRadius: [0, 0, 4, 4] }, barWidth: '35%' },
        { name: 'Saldo proyectado', type: 'line', data: weeks.map(w => w.bal), symbol: 'circle', symbolSize: 6, lineStyle: { color: T.sage, width: 2.5 }, itemStyle: { color: T.sage }, yAxisIndex: 0 },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, weeks, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Proyección de caja 13 semanas</h3>
          <p className="sub">Basado en FCO promedio de los últimos 3 meses</p>
          <div className="fig xl"><div><Chart option={projOption} style={{ height: '440px' }} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Ingresos</span>
            <span><i style={{ background: T.terra }}></i>Egresos</span>
            <span><i className="ln" style={{ background: T.sage }}></i>Saldo proyectado</span>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Detalle semanal</h3>
          <p className="sub">Proyección de flujo de caja semana a semana</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Semana</th>
                  <th className="n">Ingresos</th>
                  <th className="n">Egresos</th>
                  <th className="n">Neto</th>
                  <th className="n">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {weeks.map((w, i) => (
                  <tr key={i}>
                    <td>{w.lab}</td>
                    <td className="n">{usd(w.inflow)}</td>
                    <td className="n">{usd(w.outflow)}</td>
                    <td className={`n ${w.net >= 0 ? 't-up' : 't-dn'}`}>{usd(w.net)}</td>
                    <td className={`n ${w.bal >= 0 ? '' : 't-dn'}`}><b>{usd(w.bal)}</b></td>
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
