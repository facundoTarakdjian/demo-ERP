'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { computeCliModel } from '@/lib/models/clients'
import { getT } from '@/lib/palette'
import { usd, num, pct, chip, esc } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, CH } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'clientes')!
const SHEET = MOD.sheets.find(s => s.id === 'perdidos')!

const SEGC: Record<string, string> = { A: 'petrol', B: 'sage', C: 'sand', D: 'mist' }

export default function PerdidosSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const T = getT()
    const p = getPeriod(filters)
    const model = computeCliModel(ds, filters)

    const perdidos = model.filter(o => o.ciclo === 'Perdido').sort((a, b) => b.mAll - a.mAll)
    const recientes = perdidos.filter(o => o.tipoPerdido === 'Perdido reciente')
    const consolidados = perdidos.filter(o => o.tipoPerdido === 'Perdido consolidado')

    const totalPerdido = perdidos.reduce((s, o) => s + o.mAll / 12, 0) // monthly avg
    const reactivable = recientes.reduce((s, o) => s + o.avg, 0)

    const find = `${perdidos.length} clientes perdidos. ${recientes.length} son recientes (ventana abierta). Oportunidad de reactivación: ${usd(reactivable)}/mes.`

    const kpis = [
      { label: 'Clientes perdidos', value: String(perdidos.length), delta: `${pct(perdidos.length / (model.length || 1), 0)} de la cartera` },
      { label: 'Perdidos recientes (<60d)', value: String(recientes.length), delta: 'oportunidad de reactivar' },
      { label: 'Perdidos consolidados', value: String(consolidados.length), delta: 'proceso de recuperación' },
      { label: 'Valor en riesgo', value: usd(reactivable), delta: 'ticket mensual promedio' },
    ]

    // By segment
    const bySegPerd: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 }
    perdidos.forEach(o => { bySegPerd[o.seg] = (bySegPerd[o.seg] || 0) + 1 })

    return { p, T, find, kpis, perdidos, recientes, consolidados, bySegPerd }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const segOption = useMemo((): ChartOption => {
    const { T, bySegPerd } = computed
    const segs = ['A', 'B', 'C', 'D']
    const segColors: Record<string, string> = { A: T.petrol, B: T.sage, C: T.sand, D: T.mist }
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis' },
      xAxis: xc(T, segs.map(s => `Seg. ${s}`)),
      yAxis: { type: 'value', axisLabel: { color: T.mut }, splitLine: { lineStyle: { color: T.grid } } },
      series: [{
        type: 'bar', barWidth: '55%',
        data: segs.map(s => ({ value: bySegPerd[s] || 0, itemStyle: { color: segColors[s], borderRadius: [4, 4, 0, 0] } })),
        label: { show: true, position: 'top', color: T.ink, fontSize: 11 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, perdidos, recientes } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Perdidos por segmento</h3>
          <p className="sub">Prioridad de reactivación por valor</p>
          <div className="fig t"><div><Chart option={segOption} /></div></div>
        </section>
        <section className="card">
          <h3>Prioridades de reactivación</h3>
          <p className="sub">{recientes.length} clientes con ventana abierta</p>
          <div className="tw" style={{ maxHeight: 400 }}>
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Seg.</th>
                  <th className="n">Tipo</th>
                  <th className="n">Días perdido</th>
                  <th className="n">Ticket prom.</th>
                </tr>
              </thead>
              <tbody>
                {recientes.slice(0, 15).map((o, i) => (
                  <tr key={i}>
                    <td>
                      <span className="clink" data-cli={String(o.c.id)} style={{ cursor: 'pointer', fontWeight: 600 }}>{esc(o.c.n)}</span>
                    </td>
                    <td className="n"><span style={{ color: `var(--${SEGC[o.seg]})`, fontWeight: 700 }}>{o.seg}</span></td>
                    <td className="n"><span className="tag a">{o.tipoPerdido ?? '–'}</span></td>
                    <td className="n">{num(o.lostDays ?? 0)}</td>
                    <td className="n">{usd(o.avg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Todos los clientes perdidos</h3>
          <p className="sub">Ordenados por valor histórico</p>
          <div className="tw" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Seg.</th>
                  <th className="n">Canal</th>
                  <th className="n">Tipo</th>
                  <th className="n">Días perdido</th>
                  <th className="n">Ticket prom.</th>
                  <th className="n">Total historial</th>
                </tr>
              </thead>
              <tbody>
                {perdidos.slice(0, 40).map((o, i) => (
                  <tr key={i}>
                    <td>
                      <span className="clink" data-cli={String(o.c.id)} style={{ cursor: 'pointer' }}>{esc(o.c.n)}</span>
                    </td>
                    <td className="n"><span style={{ color: `var(--${SEGC[o.seg]})`, fontWeight: 700 }}>{o.seg}</span></td>
                    <td className="n">{CH[o.c.ch]}</td>
                    <td className="n">{o.tipoPerdido ?? '–'}</td>
                    <td className="n">{num(o.lostDays ?? 0)}</td>
                    <td className="n">{usd(o.avg)}</td>
                    <td className="n">{usd(o.mAll)}</td>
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
