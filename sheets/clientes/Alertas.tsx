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
const SHEET = MOD.sheets.find(s => s.id === 'alertas')!

const SEGC: Record<string, string> = { A: 'petrol', B: 'sage', C: 'sand', D: 'mist' }

export default function AlertasSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, alT, alS } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const T = getT()
    const p = getPeriod(filters)
    const model = computeCliModel(ds, filters)

    // Flatten all alerts
    const all = model.flatMap(o => o.alerts.map(a => ({ ...a, c: o.c, seg: o.seg, m12: o.m12, sev: a.sev })))
    all.sort((a, b) => b.sev - a.sev || b.imp - a.imp)

    const sevCount2 = all.filter(a => a.sev === 2).length
    const sevCount1 = all.filter(a => a.sev === 1).length
    const types = [...new Set(all.map(a => a.t))].sort()

    const filtered = all.filter(a => {
      if (alT !== 'Todas' && a.t !== alT) return false
      if (alS === 'Crítica' && a.sev !== 2) return false
      if (alS === 'Atención' && a.sev !== 1) return false
      return true
    })

    const find = `${all.length} alertas activas: ${sevCount2} críticas y ${sevCount1} de atención.`

    const kpis = [
      { label: 'Alertas críticas', value: String(sevCount2), delta: 'acción inmediata' },
      { label: 'Alertas de atención', value: String(sevCount1), delta: 'seguimiento' },
      { label: 'Clientes alertados', value: String(model.filter(o => o.alerts.length > 0).length), delta: `de ${model.length} en cartera` },
      { label: 'Impacto estimado', value: usd(all.reduce((s, a) => s + a.imp, 0)), delta: 'ventas en riesgo' },
    ]

    return { p, T, find, kpis, filtered, all, types, sevCount2, sevCount1 }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, alT, alS])

  const { p, T, find, kpis, filtered, types } = computed

  const setAlT = (v: string) => filters.set('alT', v)
  const setAlS = (v: string) => filters.set('alS', v)

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="row" style={{ marginBottom: 12 }}>
            <h3>Alertas activas</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <div className="tabs">
                {['Todas', ...types].map(t => (
                  <button key={t} type="button" className={alT === t ? 'on' : ''} onClick={() => setAlT(t)}>{t}</button>
                ))}
              </div>
              <div className="tabs">
                {['Todas', 'Crítica', 'Atención'].map(s => (
                  <button key={s} type="button" className={alS === s ? 'on' : ''} onClick={() => setAlS(s)}>{s}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Alerta</th>
                  <th>Cliente</th>
                  <th className="n">Seg.</th>
                  <th className="n">Severidad</th>
                  <th className="n">Impacto</th>
                  <th>Mensaje</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 60).map((a, i) => (
                  <tr key={i}>
                    <td><b>{a.t}</b></td>
                    <td>
                      <span className="clink" data-cli={String(a.c.id)} style={{ cursor: 'pointer', fontWeight: 600 }}>{esc(a.c.n)}</span>
                    </td>
                    <td className="n"><span style={{ color: `var(--${SEGC[a.seg]})`, fontWeight: 700 }}>{a.seg}</span></td>
                    <td className="n">
                      <span className={`tag ${a.sev === 2 ? 'a' : 'n'}`}>{a.sev === 2 ? 'Crítica' : 'Atención'}</span>
                    </td>
                    <td className="n">{usd(a.imp)}</td>
                    <td><small>{esc(a.msg)}</small></td>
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
