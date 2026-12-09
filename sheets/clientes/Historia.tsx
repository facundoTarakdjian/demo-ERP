'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { computeCliModel } from '@/lib/models/clients'
import { getT } from '@/lib/palette'
import { usd, pct, num, chip, esc, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, CH } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'clientes')!
const SHEET = MOD.sheets.find(s => s.id === 'historia')!

const ESTC: Record<string, string> = { Activo: 'petrol', Nuevo: 'sage', 'En riesgo': 'sand', Perdido: 'wine' }

export default function HistoriaSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, hc, hq } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const T = getT()
    const p = getPeriod(filters)
    const { CL, months, NM } = ds
    const model = computeCliModel(ds, filters)

    // Search or selected client
    const q = hq.toLowerCase()
    const searchResults = q.length >= 2
      ? model.filter(o => o.c.n.toLowerCase().includes(q)).slice(0, 20)
      : []

    // Find selected client row
    const sel = hc >= 0 ? model.find(o => o.c.id === hc) ?? null : null

    // Build monthly history for selected client
    let history: { m: number; lab: string; v: number }[] = []
    if (sel) {
      const row = sel.c.id * NM
      history = Array.from({ length: NM }, (_, m) => ({
        m, lab: mlab(months, NM, m), v: ds.cm[row + m] || 0
      }))
    }

    const find = sel
      ? `Historia clínica de ${esc(sel.c.n)}. Estado: ${sel.est}. Segmento: ${sel.seg}. Ventas 12m: ${usd(sel.m12)}.`
      : 'Seleccioná un cliente para ver su historia clínica.'

    const kpis = sel ? [
      { label: 'Ventas 12 meses', value: usd(sel.m12), delta: '' },
      { label: 'Frecuencia de compra', value: sel.freq ? `${num(Math.round(sel.freq))} días` : '–', delta: '' },
      { label: 'Días sin comprar', value: num(sel.days), delta: sel.freq && sel.days > sel.freq ? 'Demorado' : '' },
      { label: 'Total compras', value: num(sel.compras), delta: `desde ${months[sel.fp]?.mes ?? ''}` },
      { label: 'Ticket promedio', value: usd(sel.avg), delta: '' },
      { label: 'Estado', value: sel.est, delta: `Ciclo: ${sel.ciclo}` },
    ] : []

    return { p, T, find, kpis, model, sel, history, searchResults, months, NM }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, hc, hq])

  const histOption = useMemo((): ChartOption => {
    const { T, history } = computed
    if (!history.length) return {}
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, history.map(h => h.lab), { axisLabel: { color: T.mut, fontSize: 10, hideOverlap: true } }),
      yAxis: yv(T),
      series: [{
        type: 'bar',
        data: history.map(h => ({ value: h.v, itemStyle: { color: h.v > 0 ? T.petrol : T.line, borderRadius: [4, 4, 0, 0] } })),
        barWidth: '65%',
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, sel, searchResults } = computed

  const setHq = (v: string) => filters.set('hq', v)
  const setHc = (id: number) => { filters.set('hc', id); filters.set('hq', '') }

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Buscar cliente</h3>
          <input
            type="search"
            placeholder="Nombre del cliente…"
            value={hq}
            onChange={e => setHq(e.target.value)}
            style={{ width: '100%', marginBottom: 8 }}
          />
          {searchResults.length > 0 && (
            <div className="tw" style={{ maxHeight: 200 }}>
              <table>
                <tbody>
                  {searchResults.map((o, i) => (
                    <tr key={i} style={{ cursor: 'pointer' }} onClick={() => setHc(o.c.id)}>
                      <td>{esc(o.c.n)}</td>
                      <td className="n">{o.seg}</td>
                      <td className="n" style={{ color: `var(--${ESTC[o.est]})` }}>{o.est}</td>
                      <td className="n">{usd(o.m12)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {sel && (
        <>
          <div className="kpis">
            {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
          </div>

          <div className="grid" style={{ marginBottom: 16 }}>
            <section className="card">
              <h3>Historia de compras: {esc(sel.c.n)}</h3>
              <p className="sub">Venta mensual en todo el historial</p>
              <div className="fig xl"><div><Chart option={histOption} style={{ height: '440px' }} /></div></div>
            </section>
          </div>

          {sel.alerts.length > 0 && (
            <div className="grid" style={{ marginBottom: 16 }}>
              <section className="card">
                <h3>Alertas activas</h3>
                <div className="tw">
                  <table>
                    <tbody>
                      {sel.alerts.map((a, i) => (
                        <tr key={i}>
                          <td><b>{a.t}</b></td>
                          <td>{esc(a.msg)}</td>
                          <td className="n"><span className={`tag ${a.sev === 2 ? 'a' : 'n'}`}>{a.sev === 2 ? 'Crítica' : 'Atención'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </>
  )
}
