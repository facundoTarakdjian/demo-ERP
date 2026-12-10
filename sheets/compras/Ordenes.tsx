'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { getT } from '@/lib/palette'
import { usd, num, esc } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'compras')!
const SHEET = MOD.sheets.find(s => s.id === 'ordenes')!

function fdate(d: string | undefined): string {
  if (!d) return '–'
  const dt = new Date(d)
  return isNaN(dt.getTime()) ? d : `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`
}

export default function OrdenesSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const hasScope = z >= 0 || ch >= 0 || vend >= 0 || line >= 0
    const scopeNote = hasScope ? 'Órdenes de compra consolidadas; el filtro aplica al alcance de ventas' : ''
    const T = getT()
    const p = getPeriod(filters)
    const { PO, SUP } = ds

    const open = PO.filter(o => o.st === 'Atrasada' || o.st === 'En tránsito' || o.st === 'Confirmada')
    const late = open.filter(o => o.late > 0)
    const totAmt = open.reduce((s, o) => s + o.amt, 0)

    const find = `${open.length} órdenes abiertas por ${usd(totAmt)}. ${late.length} con retraso.`

    const kpis = [
      { label: 'Órdenes abiertas', value: String(open.length), delta: '' },
      { label: 'Monto total', value: usd(totAmt), delta: '' },
      { label: 'Con retraso', value: String(late.length), delta: late.length > 0 ? 'atención' : 'OK' },
      { label: 'Retraso promedio', value: late.length ? `${num(Math.round(late.reduce((s, o) => s + o.late, 0) / late.length))} días` : '–', delta: '' },
    ]

    // By supplier
    const bySup = SUP.map((s2, si) => {
      const ords = open.filter(o => o.sup === si)
      return { s2, si, count: ords.length, amt: ords.reduce((s, o) => s + o.amt, 0), late: ords.filter(o => o.late > 0).length }
    }).filter(r => r.count > 0).sort((a, b) => b.amt - a.amt)

    return { p, T, find, kpis, open, late, bySup, totAmt, SUP, scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const supOption = useMemo((): ChartOption => {
    const { T, bySup } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 120 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => usd(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: bySup.map(r => r.s2.n), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [{
        type: 'bar', barWidth: '55%',
        data: bySup.map(r => ({ value: r.amt, itemStyle: { color: r.late > 0 ? T.terra : T.mist, borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: 'right', formatter: (q: { value: number }) => usd(q.value), color: T.ink, fontSize: 11 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, open, bySup, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Monto por proveedor</h3>
          <p className="sub">Órdenes abiertas</p>
          <div className="fig t"><div><Chart option={supOption} /></div></div>
        </section>
        <section className="card">
          <h3>Resumen por proveedor</h3>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Proveedor</th>
                  <th className="n">Órdenes</th>
                  <th className="n">Monto</th>
                  <th className="n">Con retraso</th>
                </tr>
              </thead>
              <tbody>
                {bySup.map((r, i) => (
                  <tr key={i}>
                    <td>{esc(r.s2.n)}</td>
                    <td className="n">{r.count}</td>
                    <td className="n">{usd(r.amt)}</td>
                    <td className={`n ${r.late > 0 ? 't-dn' : ''}`}>{r.late}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Detalle de órdenes abiertas</h3>
          <div className="tw" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Proveedor</th>
                  <th className="n">Monto</th>
                  <th className="n">Emitida</th>
                  <th className="n">ETA</th>
                  <th className="n">Retraso</th>
                  <th className="n">Estado</th>
                </tr>
              </thead>
              <tbody>
                {open.map((o, i) => (
                  <tr key={i}>
                    <td><small>{o.id}</small></td>
                    <td>{esc(ds.SUP[o.sup]?.n ?? '')}</td>
                    <td className="n">{usd(o.amt)}</td>
                    <td className="n">{fdate(o.em)}</td>
                    <td className="n">{fdate(o.eta)}</td>
                    <td className={`n ${o.late > 0 ? 't-dn' : ''}`}>{o.late > 0 ? `+${o.late}d` : '–'}</td>
                    <td className="n"><span className={`tag ${o.late > 0 ? 'a' : 'n'}`}>{o.late > 0 ? 'Retrasada' : 'En tiempo'}</span></td>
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
