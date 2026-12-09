'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { computeCliModel } from '@/lib/models/clients'
import { getT } from '@/lib/palette'
import { usd, num, esc } from '@/lib/format'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'

const MOD = MODS.find(m => m.id === 'clientes')!
const SHEET = MOD.sheets.find(s => s.id === 'llamar')!

const ESTC: Record<string, string> = { Activo: 'petrol', Nuevo: 'sage', 'En riesgo': 'sand', Perdido: 'wine' }
const SEGC: Record<string, string> = { A: 'petrol', B: 'sage', C: 'sand', D: 'mist' }

function fdate(d: Date): string {
  return d ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}` : '–'
}

export default function LlamarSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, lv } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const T = getT()
    const p = getPeriod(filters)
    const { VEND } = ds
    const model = computeCliModel(ds, filters)

    // Build call list: clients to call this week
    const hoy = p.end

    const callList = model.filter(o => {
      if (o.ciclo === 'Perdido') return false
      if (lv >= 0 && o.c.v !== lv) return false
      // Call if: has alert, or reorder is due, or new without 2nd order
      return o.sev > 0 || (o.next && o.next <= new Date(hoy.getTime() + 7 * 86400000))
    }).sort((a, b) => {
      if (b.sev !== a.sev) return b.sev - a.sev
      return b.m12 - a.m12
    })

    const urgent = callList.filter(o => o.sev === 2)
    const normal = callList.filter(o => o.sev < 2)

    const find = `${callList.length} clientes para contactar esta semana: ${urgent.length} urgentes y ${normal.length} de seguimiento.`

    const kpis = [
      { label: 'Para llamar esta semana', value: String(callList.length), delta: '' },
      { label: 'Urgentes (crítica)', value: String(urgent.length), delta: 'acción inmediata' },
      { label: 'Seguimiento', value: String(normal.length), delta: '' },
      { label: 'Valor en cartera', value: usd(callList.reduce((s, o) => s + o.m12, 0)), delta: 'ventas 12m' },
    ]

    return { p, T, find, kpis, callList, urgent, normal, VEND }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, lv])

  const { p, T, find, kpis, callList, VEND } = computed

  const setLv = (v: number) => filters.set('lv', v)

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="row" style={{ marginBottom: 12 }}>
            <h3>Lista de llamadas</h3>
            <div className="tabs">
              <button type="button" className={lv === -1 ? 'on' : ''} onClick={() => setLv(-1)}>Todos</button>
              {VEND.map((v, i) => (
                <button key={i} type="button" className={lv === v.id ? 'on' : ''} onClick={() => setLv(v.id)}>{v.n}</button>
              ))}
            </div>
          </div>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Seg.</th>
                  <th className="n">Estado</th>
                  <th className="n">Alerta</th>
                  <th className="n">Días sin comprar</th>
                  <th className="n">Próximo pedido</th>
                  <th className="n">Ticket prom.</th>
                  <th>Acción sugerida</th>
                </tr>
              </thead>
              <tbody>
                {callList.slice(0, 50).map((o, i) => {
                  const alertMsg = o.alerts[0]?.t ?? (o.next ? 'Reorden próximo' : '')
                  return (
                    <tr key={i} className={o.sev === 2 ? 'row-alert' : ''}>
                      <td>
                        <span className="clink" data-cli={String(o.c.id)} style={{ cursor: 'pointer', fontWeight: 600 }}>{esc(o.c.n)}</span>
                      </td>
                      <td className="n"><span style={{ color: `var(--${SEGC[o.seg]})`, fontWeight: 700 }}>{o.seg}</span></td>
                      <td className="n"><span style={{ color: `var(--${ESTC[o.est]})` }}>{o.est}</span></td>
                      <td className="n">{alertMsg ? <span className={`tag ${o.sev === 2 ? 'a' : 'n'}`}>{alertMsg}</span> : '–'}</td>
                      <td className={`n ${o.freq && o.days > o.freq * 1.6 ? 't-dn' : ''}`}>{num(o.days)}</td>
                      <td className="n">{o.next ? fdate(o.next) : '–'}</td>
                      <td className="n">{usd(o.avg)}</td>
                      <td><small>{o.alerts[0]?.msg ?? (o.next ? `Reorden estimado ${fdate(o.next)}` : '–')}</small></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  )
}
