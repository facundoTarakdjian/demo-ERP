'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { computeUC, ZONE_TO_BRANCH } from '@/lib/models/finance'
import { computeStock } from '@/lib/models/stock'
import { getT } from '@/lib/palette'
import { usd, num, esc } from '@/lib/format'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, BR } from '@/lib/nav/modules'

const MOD = MODS.find(m => m.id === 'stock')!
const SHEET = MOD.sheets.find(s => s.id === 'reposicion')!

function fdate(d: Date | null): string {
  if (!d || isNaN(d.getTime())) return '–'
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export default function ReposicionSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, sq } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const UC = computeUC(ds)
    const rawSTK = computeStock(ds, UC)
    const branch = z >= 0 ? ZONE_TO_BRANCH[z] : -1
    const STK = z >= 0 ? rawSTK.map(x => {
      const uf = x.sbr[branch] ?? 0
      const df = x.br[branch] ?? 0
      return { ...x, units: Math.round(x.units * uf), daily: x.daily * df, val: x.val * uf, k12: x.k12 * df }
    }) : rawSTK
    const noteStock = z >= 0 ? `Stock del ${BR[ZONE_TO_BRANCH[z]]}` : 'Stock consolidado de los 4 centros de distribución'
    const T = getT()
    const p = getPeriod(filters)

    // Items that need reorder
    const toOrder = STK.filter(x => x.rs === 'Pedir ya' || x.rs === 'Pedir esta quincena' || x.rs === 'Quiebre inevitable')
      .sort((a, b) => a.st - b.st || a.cover - b.cover)

    const q = sq.toLowerCase()
    const filtered = q.length >= 2 ? toOrder.filter(x => x.p.n.toLowerCase().includes(q)) : toOrder

    const totSug = toOrder.reduce((s, x) => s + x.sug * (UC[x.i] || 0), 0)
    const urgente = toOrder.filter(x => x.rs === 'Quiebre inevitable' || x.rs === 'Pedir ya').length

    const find = `${toOrder.length} SKUs requieren reposición. ${urgente} urgentes. Inversión estimada: ${usd(totSug)}.`

    const kpis = [
      { label: 'SKUs a reponer', value: String(toOrder.length), delta: '' },
      { label: 'Urgentes', value: String(urgente), delta: 'quiebre o pedir ya' },
      { label: 'Inversión estimada', value: usd(totSug), delta: '' },
      { label: 'Unidades a pedir', value: num(toOrder.reduce((s, x) => s + x.sug, 0)), delta: 'sugeridas' },
    ]

    return { p, T, find, kpis, filtered, toOrder, UC, noteStock }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, sq])

  const { p, T, find, kpis, filtered, noteStock } = computed

  const setSq = (v: string) => filters.set('sq', v)

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={noteStock} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="row" style={{ marginBottom: 12 }}>
            <h3>Lista de reposición</h3>
            <input
              type="search"
              placeholder="Buscar SKU…"
              value={filters.sq}
              onChange={e => setSq(e.target.value)}
              style={{ flex: 1, maxWidth: 300 }}
            />
          </div>
          <div className="tw" style={{ maxHeight: 600 }}>
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th className="n">Situación</th>
                  <th className="n">Stock actual</th>
                  <th className="n">Cobertura</th>
                  <th className="n">Lead time</th>
                  <th className="n">Fecha límite</th>
                  <th className="n">Sugerido</th>
                  <th className="n">Inversión</th>
                  <th className="n">En tránsito</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 60).map((x, i) => (
                  <tr key={i} className={x.rs === 'Quiebre inevitable' || x.rs === 'Pedir ya' ? 'row-alert' : ''}>
                    <td>
                      <span className="nm">{esc(x.p.n)}</span>
                      <span className="mt">{x.p.code}</span>
                    </td>
                    <td className="n"><span className={`tag ${x.rs === 'Quiebre inevitable' ? 'a' : 'n'}`}>{x.rs}</span></td>
                    <td className="n">{num(x.units)}</td>
                    <td className={`n ${isFinite(x.cover) && x.cover < x.lead ? 't-dn' : ''}`}>{isFinite(x.cover) ? `${num(Math.round(x.cover))}d` : '∞'}</td>
                    <td className="n">{num(x.lead)}d</td>
                    <td className="n">{fdate(x.limDate)}</td>
                    <td className="n"><b>{num(x.sug)}</b></td>
                    <td className="n">{usd(x.sug * (computed.UC[x.i] || 0))}</td>
                    <td className="n">{x.tr ? num(x.tr.units) : '–'}</td>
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
