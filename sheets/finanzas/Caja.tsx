'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, sum } from '@/lib/models/aggregations'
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
const SHEET = MOD.sheets.find(s => s.id === 'caja')!

export default function CajaSheet() {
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

    const s = (a: ArrayLike<number>) => sum(a, p.a, p.b)

    const fco = s(FIN.fco), cob = s(FIN.cob), pag = s(FIN.pag), opx = s(FIN.opx)
    const cashEnd = FIN.cash[p.b], cashStart = p.a > 0 ? FIN.cash[p.a - 1] : 1350000

    const find = `Flujo de caja operativo ${usd(fco)} en el período. Saldo de caja al cierre: ${usd(cashEnd)}.`

    const kpis = [
      { label: 'Flujo caja operativo', value: usd(fco), delta: '' },
      { label: 'Cobranzas', value: usd(cob), delta: '' },
      { label: 'Pagos a proveedores', value: usd(pag), delta: '' },
      { label: 'Gastos operativos', value: usd(opx), delta: '' },
      { label: 'Saldo inicial', value: usd(cashStart), delta: '' },
      { label: 'Saldo final de caja', value: usd(cashEnd), delta: chip(cashEnd / cashStart - 1) + ' vs inicio' },
    ]

    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    return { p, T, find, kpis, ms, FIN, months, NM, scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const cashOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: 'Saldo de caja', type: 'line', data: ms.map(m => FIN.cash[m]), symbol: 'circle', symbolSize: 6, lineStyle: { color: T.petrol, width: 3 }, itemStyle: { color: T.petrol }, areaStyle: { color: T.petrol + '1a' } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const fcoOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: 'Cobranzas', type: 'bar', data: ms.map(m => FIN.cob[m]), itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] }, barWidth: '30%' },
        { name: 'Pagos', type: 'bar', data: ms.map(m => -(FIN.pag[m] + FIN.opx[m])), itemStyle: { color: T.terra + 'aa', borderRadius: [0, 0, 4, 4] }, barWidth: '30%' },
        { name: 'FCO', type: 'line', data: ms.map(m => FIN.fco[m]), symbol: 'none', lineStyle: { color: T.sage, width: 2 } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, ms, FIN, months, NM, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Saldo de caja</h3>
          <p className="sub">Evolución del saldo disponible</p>
          <div className="fig t"><div><Chart option={cashOption} /></div></div>
        </section>
        <section className="card">
          <h3>Flujo de caja operativo</h3>
          <p className="sub">Cobranzas, pagos y FCO mensual</p>
          <div className="fig t"><div><Chart option={fcoOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Cobranzas</span>
            <span><i style={{ background: T.terra }}></i>Pagos</span>
            <span><i className="ln" style={{ background: T.sage }}></i>FCO</span>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Detalle mensual de caja</h3>
          <p className="sub">{p.lab}</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Mes</th>
                  <th className="n">Cobranzas</th>
                  <th className="n">Pagos prov.</th>
                  <th className="n">Gastos op.</th>
                  <th className="n">FCO</th>
                  <th className="n">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {ms.map(m => (
                  <tr key={m}>
                    <td>{mlab(months, NM, m)}</td>
                    <td className="n">{usd(FIN.cob[m])}</td>
                    <td className="n">{usd(FIN.pag[m])}</td>
                    <td className="n">{usd(FIN.opx[m])}</td>
                    <td className={`n ${FIN.fco[m] >= 0 ? 't-up' : 't-dn'}`}><b>{usd(FIN.fco[m])}</b></td>
                    <td className="n"><b>{usd(FIN.cash[m])}</b></td>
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
