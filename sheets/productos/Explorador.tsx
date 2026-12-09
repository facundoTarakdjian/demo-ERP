'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group } from '@/lib/models/aggregations'
import { getT } from '@/lib/palette'
import { usd, pct, chip, num, esc } from '@/lib/format'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'

const MOD = MODS.find(m => m.id === 'productos')!
const SHEET = MOD.sheets.find(s => s.id === 'explorador')!

export default function ExploradorSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, pq, ps, pd, pg } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RF, RL } = rowIdx
    const { P, FAM, facts: F } = ds

    // Group by SKU or family depending on pg
    const isFam = pg === 'fam'
    const isLine = pg === 'line'

    const rows = isFam
      ? group(ds, idx, RZ, i => RF[i], true, filters).map(r => ({
          key: r.k, name: FAM[r.k]?.n ?? '', code: '', n: r.n, mg: r.mg, q: r.q, vr: r.vr, ds2: r.ds, clients: r.cs?.size ?? 0,
        }))
      : isLine
      ? group(ds, idx, RZ, i => RL[i], true, filters).map(r => ({
          key: r.k, name: ds.LN[r.k] ?? '', code: '', n: r.n, mg: r.mg, q: r.q, vr: r.vr, ds2: r.ds, clients: r.cs?.size ?? 0,
        }))
      : group(ds, idx, RZ, i => F.P[i], true, filters).map(r => ({
          key: r.k, name: P[r.k]?.n ?? '', code: P[r.k]?.code ?? '', n: r.n, mg: r.mg, q: r.q, vr: r.vr, ds2: r.ds, clients: r.cs?.size ?? 0,
        }))

    // Filter by search query
    const q = pq.toLowerCase()
    const filtered = q.length >= 2 ? rows.filter(r => r.name.toLowerCase().includes(q)) : rows

    // Sort
    const sorted = [...filtered].sort((a, b) => {
      const mult = pd || -1
      const ka = a[ps as keyof typeof a] as number ?? 0
      const kb = b[ps as keyof typeof b] as number ?? 0
      return (kb - ka) * mult
    })

    const totN = rows.reduce((s, r) => s + r.n, 0)
    const find = `${sorted.length} resultados. Total ventas: ${usd(totN)}.`

    const kpis = [
      { label: 'Resultados', value: String(sorted.length), delta: '' },
      { label: 'Ventas totales', value: usd(totN), delta: '' },
    ]

    return { p, T, find, kpis, sorted, totN }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, pq, ps, pd, pg])

  const { p, T, find, kpis, sorted, totN } = computed

  const setPs = (key: string) => {
    if (filters.ps === key) {
      filters.set('pd', (filters.pd || -1) * -1)
    } else {
      filters.set('ps', key)
      filters.set('pd', -1)
    }
  }

  const setPq = (v: string) => filters.set('pq', v)
  const setPg = (v: string) => filters.set('pg', v)

  const sortIcon = (key: string) => filters.ps === key ? (filters.pd === -1 ? ' ↓' : ' ↑') : ''

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="row" style={{ marginBottom: 12, gap: 12 }}>
            <div className="tabs">
              <button type="button" className={filters.pg === 'sku' ? 'on' : ''} onClick={() => setPg('sku')}>SKU</button>
              <button type="button" className={filters.pg === 'fam' ? 'on' : ''} onClick={() => setPg('fam')}>Familia</button>
              <button type="button" className={filters.pg === 'line' ? 'on' : ''} onClick={() => setPg('line')}>Línea</button>
            </div>
            <input
              type="search"
              placeholder="Buscar…"
              value={filters.pq}
              onChange={e => setPq(e.target.value)}
              style={{ flex: 1, minWidth: 200 }}
            />
          </div>
          <div className="tw" style={{ maxHeight: 600 }}>
            <table>
              <thead>
                <tr>
                  <th style={{ cursor: 'pointer' }} onClick={() => setPs('name')}>
                    {filters.pg === 'sku' ? 'Producto' : filters.pg === 'fam' ? 'Familia' : 'Línea'}{sortIcon('name')}
                  </th>
                  <th className="n" style={{ cursor: 'pointer' }} onClick={() => setPs('n')}>Ventas{sortIcon('n')}</th>
                  <th className="n" style={{ cursor: 'pointer' }} onClick={() => setPs('vr')}>vs {p.py}{sortIcon('vr')}</th>
                  <th className="n" style={{ cursor: 'pointer' }} onClick={() => setPs('mg')}>Margen{sortIcon('mg')}</th>
                  <th className="n" style={{ cursor: 'pointer' }} onClick={() => setPs('q')}>Unidades{sortIcon('q')}</th>
                  <th className="n" style={{ cursor: 'pointer' }} onClick={() => setPs('ds2')}>Descuento{sortIcon('ds2')}</th>
                  <th className="n">Participación</th>
                  {filters.pg === 'sku' && <th className="n">Código</th>}
                </tr>
              </thead>
              <tbody>
                {sorted.slice(0, 100).map((r, i) => (
                  <tr key={i}>
                    <td>{esc(r.name)}</td>
                    <td className="n">{usd(r.n)}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: isFinite(r.vr) ? chip(r.vr) : '–' }} />
                    <td className="n">{pct(r.mg)}</td>
                    <td className="n">{num(Math.round(r.q))}</td>
                    <td className="n">{pct(r.ds2)}</td>
                    <td className="n">{pct(r.n / (totN || 1))}</td>
                    {filters.pg === 'sku' && <td className="n"><small>{r.code}</small></td>}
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
