'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT } from '@/lib/palette'
import { usd, pct, num, chip, esc, mlab } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'finanzas')!
const SHEET = MOD.sheets.find(s => s.id === 'cobranzas')!

export default function CobranzasSheet() {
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
    const { CL } = ds

    // AR aging buckets: sum across all clients
    const aging = [0, 0, 0, 0, 0] // 0-30, 30-60, 60-90, 90+, total
    const topDebtors: { n: string; bal: number; limit: number; ar: number[] }[] = []

    for (const cl of CL) {
      const bal = cl.ar.reduce((s, v) => s + v, 0)
      if (bal > 0) {
        for (let b = 0; b < 5; b++) aging[b] += cl.ar[b] || 0
        topDebtors.push({ n: cl.n, bal, limit: cl.limit, ar: cl.ar })
      }
    }
    topDebtors.sort((a, b) => b.bal - a.bal)

    const totalAR = aging.reduce((s, v) => s + v, 0)
    const overdue90 = aging[4] || 0
    const dso = FIN.dso[p.b]

    const find = `Saldo total en cuentas por cobrar: ${usd(totalAR)}. DSO: ${num(Math.round(dso))} días. Vencido +90 días: ${usd(overdue90)} (${pct(overdue90 / totalAR)}).`

    const kpis = [
      { label: 'Total AR', value: usd(totalAR), delta: '' },
      { label: 'DSO', value: `${num(Math.round(dso))} días`, delta: '' },
      { label: 'Corriente (0-30 días)', value: usd(aging[0] + aging[1]), delta: pct((aging[0] + aging[1]) / totalAR) },
      { label: 'Vencido +30 días', value: usd(aging[2] + aging[3] + aging[4]), delta: pct((aging[2] + aging[3] + aging[4]) / totalAR) },
      { label: 'Vencido +90 días', value: usd(overdue90), delta: pct(overdue90 / totalAR) },
      { label: 'Clientes con deuda', value: String(topDebtors.length), delta: `de ${CL.length} activos` },
    ]

    const agingLabels = ['0-30 días', '31-60 días', '61-90 días', '91-120 días', '+120 días']
    const { months, NM } = ds

    return { p, T, find, kpis, aging, agingLabels, topDebtors, totalAR, FIN, scopeNote, months, NM }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const agingOption = useMemo((): ChartOption => {
    const { T, aging, agingLabels, totalAR } = computed
    const colors = [T.petrol, T.sage, T.sand, T.terra, T.wine]
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      tooltip: { ...tip(T), trigger: 'item', valueFormatter: (v: unknown) => typeof v === 'number' ? `${usd(v)} (${pct(v / totalAR)})` : String(v) },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        data: agingLabels.map((l, i) => ({ name: l, value: aging[i] })),
        itemStyle: { borderRadius: 4, borderWidth: 2, borderColor: T.panel },
        color: colors,
        label: { formatter: (q: { name: string; percent: number }) => `${q.name}\n${q.percent.toFixed(1)}%`, fontSize: 11, color: T.ink },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const dsoOption = useMemo((): ChartOption => {
    const { T, FIN, p, months, NM } = computed
    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? `${num(Math.round(v))} días` : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => `${Math.round(v)}d` }, splitLine: { lineStyle: { color: T.grid } } },
      series: [{
        type: 'line', data: ms.map(m => FIN.dso[m]), symbol: 'circle', symbolSize: 5,
        lineStyle: { color: T.petrol, width: 2.5 }, itemStyle: { color: T.petrol }, areaStyle: { color: T.petrol + '1a' },
        markLine: { silent: true, symbol: 'none', data: [{ yAxis: 30 }], lineStyle: { color: T.terra, type: 'dashed' as const }, label: { show: false } },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, aging, agingLabels, topDebtors, totalAR, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Aging de cuentas por cobrar</h3>
          <p className="sub">Distribución por antigüedad</p>
          <div className="fig t"><div><Chart option={agingOption} /></div></div>
        </section>
        <section className="card">
          <h3>Evolución del DSO</h3>
          <p className="sub">Días de ventas en cuentas por cobrar</p>
          <div className="fig t"><div><Chart option={dsoOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Top deudores</h3>
          <p className="sub">Clientes ordenados por saldo</p>
          <div className="tw" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Saldo total</th>
                  <th className="n">Corriente</th>
                  <th className="n">30-60d</th>
                  <th className="n">60-90d</th>
                  <th className="n">+90d</th>
                  <th className="n">Límite</th>
                </tr>
              </thead>
              <tbody>
                {topDebtors.slice(0, 20).map((cl, i) => (
                  <tr key={i}>
                    <td>{esc(cl.n)}</td>
                    <td className="n"><b>{usd(cl.bal)}</b></td>
                    <td className="n">{usd(cl.ar[0] || 0)}</td>
                    <td className="n">{usd(cl.ar[1] || 0)}</td>
                    <td className="n">{usd(cl.ar[2] || 0)}</td>
                    <td className={`n ${(cl.ar[3] || 0) + (cl.ar[4] || 0) > 0 ? 't-dn' : ''}`}>{usd((cl.ar[3] || 0) + (cl.ar[4] || 0))}</td>
                    <td className={`n ${cl.bal > cl.limit ? 't-dn' : ''}`}>{usd(cl.limit)}</td>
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
