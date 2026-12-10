'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT } from '@/lib/palette'
import { usd, num, chip } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'finanzas')!
const SHEET = MOD.sheets.find(s => s.id === 'proyeccion')!

// Realistic weekly pattern multipliers (13 weeks)
// Inflows: spikes on collection weeks (end-of-month, mid-month settlements)
const IN_PAT  = [0.75, 1.55, 0.80, 1.60, 0.70, 1.50, 0.85, 1.65, 0.65, 1.55, 0.90, 1.50, 0.75]
// Outflows: spikes on payroll (even weeks) + big supplier payments (weeks 1, 5, 9)
const OUT_PAT = [1.70, 0.80, 1.20, 1.60, 1.80, 0.75, 1.25, 1.55, 1.75, 0.80, 1.20, 1.50, 1.05]

// Key event labels per week (0-indexed)
const EVENTS: Record<number, string> = {
  0: 'Vto. proveedor',
  1: 'Cobranza fin mes',
  3: 'Nómina + cobranza',
  4: 'Vto. proveedor',
  5: 'Cobranza',
  7: 'Nómina + cobranza',
  8: 'Vto. proveedor',
  11: 'Nómina + cobranza',
}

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

    const cashNow = FIN.cash[p.b]
    // Average monthly FCO last 3 months → weekly base
    const recentFco = FIN.fco.slice(Math.max(0, p.b - 2), p.b + 1)
    const avgMonthlyFco = recentFco.reduce((s, v) => s + v, 0) / Math.max(1, recentFco.length)
    const weeklyNet = avgMonthlyFco / 4

    // Gross inflow/outflow calibrated so that net ≈ weeklyNet on average
    // Ratio: inflows are ~2.5× net, outflows are ~1.5× net
    const baseIn  = Math.abs(weeklyNet) * 2.5
    const baseOut = Math.abs(weeklyNet) * 1.5

    // Actual date labels starting from Dec 3, 2026
    const start = new Date(2026, 11, 3)
    const fmtDate = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`

    const weeks: {
      w: number; lab: string; date: string; inflow: number; outflow: number; net: number; bal: number; event: string
    }[] = []
    let bal = cashNow
    for (let w = 0; w < 13; w++) {
      const d = new Date(start)
      d.setDate(d.getDate() + w * 7)
      const inflow  =  baseIn  * (IN_PAT[w]  ?? 1)
      const outflow = -baseOut * (OUT_PAT[w] ?? 1)
      const net = inflow + outflow
      bal += net
      weeks.push({
        w,
        lab: `${fmtDate(d)}`,
        date: `Sem ${w + 1} (${fmtDate(d)})`,
        inflow,
        outflow,
        net,
        bal,
        event: EVENTS[w] ?? '',
      })
    }

    const minBal   = Math.min(...weeks.map(w => w.bal))
    const minWeek  = weeks.findIndex(w => w.bal === minBal)
    const threshold = cashNow * 0.25   // alerta si caja < 25% del nivel actual
    const hasAlert  = minBal < threshold

    const find = `Proyección de caja a 13 semanas desde ${weeks[0].date}. Mínimo proyectado ${usd(minBal)}${hasAlert ? ' — por debajo del umbral mínimo' : ' — caja positiva todo el horizonte'}.`

    const kpis = [
      { label: 'Saldo de caja actual',     value: usd(cashNow),               delta: '' },
      { label: 'FCO promedio mensual',     value: usd(avgMonthlyFco * 4),     delta: 'últimos 3 meses' },
      { label: 'Saldo al final (Sem 13)',  value: usd(weeks[12]?.bal ?? cashNow), delta: chip((weeks[12]?.bal ?? cashNow) / cashNow - 1) + ' vs hoy' },
      { label: 'Mínimo proyectado',        value: usd(minBal),                delta: hasAlert ? '⚠ Bajo umbral mínimo' : 'Positivo' },
      { label: 'Semana más crítica',       value: weeks[minWeek]?.date ?? '–', delta: `Saldo: ${usd(minBal)}` },
      { label: 'Umbral de alerta',         value: usd(threshold),             delta: '25% del saldo actual' },
    ]

    return { p, T, find, kpis, weeks, cashNow, minBal, minWeek, threshold, hasAlert, scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const projOption = useMemo((): ChartOption => {
    const { T, weeks, cashNow, minBal, minWeek, threshold, hasAlert } = computed

    return {
      animationDuration: 800,
      textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      grid: { ...baseGrid, right: 20 },
      tooltip: {
        ...tip(T), trigger: 'axis',
        formatter: (params: { seriesName: string; value: number; name: string }[]) => {
          const w = weeks[params[0] ? weeks.findIndex(wk => wk.lab === params[0].name) : 0]
          if (!w) return ''
          const ev = w.event ? `<br><span style="color:var(--sand)">${w.event}</span>` : ''
          return params.map(p => `${p.seriesName}: <b>${usd(p.value)}</b>`).join('<br>') + ev
        },
      },
      xAxis: xc(T, weeks.map(w => w.lab), { axisLabel: { color: T.mut, fontSize: 10 } }),
      yAxis: yv(T),
      series: [
        {
          name: 'Ingresos',
          type: 'bar',
          data: weeks.map(w => w.inflow),
          itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] },
          barMaxWidth: 28,
          stack: 'flows',
        },
        {
          name: 'Egresos',
          type: 'bar',
          data: weeks.map(w => w.outflow),
          itemStyle: { color: T.terra + 'bb', borderRadius: [0, 0, 4, 4] },
          barMaxWidth: 28,
          stack: 'flows',
        },
        {
          name: 'Saldo proyectado',
          type: 'line',
          data: weeks.map((w, i) => ({
            value: w.bal,
            itemStyle: { color: hasAlert && w.bal < threshold ? T.wine : T.sage },
          })),
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { color: T.sage, width: 2.5 },
          itemStyle: { color: T.sage },
          markPoint: {
            data: [
              {
                coord: [minWeek, minBal],
                symbol: 'arrow',
                symbolSize: 16,
                symbolRotate: 180,
                itemStyle: { color: hasAlert ? T.wine : T.terra },
                label: {
                  show: true,
                  formatter: `Mínimo\n${usd(minBal)}`,
                  color: T.ink,
                  fontSize: 10,
                  position: 'bottom',
                  offset: [0, 8],
                },
              },
            ],
          },
          markLine: {
            silent: true,
            symbol: 'none',
            data: [
              {
                yAxis: threshold,
                lineStyle: { color: T.wine, type: 'dashed' as const, width: 1.5 },
                label: { show: true, formatter: 'Umbral mínimo', color: T.wine, fontSize: 10, position: 'insideStartTop' },
              },
            ],
          },
        },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, weeks, hasAlert, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Proyección de caja — 13 semanas</h3>
          <p className="sub">Barras: ingresos/egresos semanales estimados · Línea: saldo acumulado · Línea punteada: umbral de alerta</p>
          <div className="fig xl"><div><Chart option={projOption} style={{ height: '420px' }} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Ingresos estimados</span>
            <span><i style={{ background: T.terra }}></i>Egresos estimados</span>
            <span><i className="ln" style={{ background: T.sage }}></i>Saldo proyectado</span>
            {hasAlert && <span style={{ color: 'var(--wine)', fontWeight: 600 }}>⚠ Semana crítica por debajo del umbral</span>}
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Detalle semanal</h3>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Semana</th>
                  <th>Evento</th>
                  <th className="n">Ingresos est.</th>
                  <th className="n">Egresos est.</th>
                  <th className="n">Neto</th>
                  <th className="n">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {weeks.map((w, i) => (
                  <tr key={i} style={hasAlert && w.bal < computed.threshold ? { background: 'var(--wine)11' } : {}}>
                    <td><b>{w.date}</b></td>
                    <td style={{ color: 'var(--sand)', fontSize: '0.85rem' }}>{w.event}</td>
                    <td className="n">{usd(w.inflow)}</td>
                    <td className="n">{usd(w.outflow)}</td>
                    <td className={`n ${w.net >= 0 ? 't-up' : 't-dn'}`}>{usd(w.net)}</td>
                    <td className={`n ${w.bal < computed.threshold ? 't-dn' : ''}`}><b>{usd(w.bal)}</b></td>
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
