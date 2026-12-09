'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, byMonth, sum } from '@/lib/models/aggregations'
import { getT } from '@/lib/palette'
import { usd, pct, num, esc } from '@/lib/format'
import { tip, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'productos')!
const SHEET = MOD.sheets.find(s => s.id === 'abcxyz')!

export default function AbcxyzSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ } = rowIdx
    const { P, FAM, facts: F } = ds

    const prods = group(ds, idx, RZ, i => F.P[i], false, filters).sort((a, b) => b.n - a.n)
    const totN = prods.reduce((s, x) => s + x.n, 0)

    // ABC classification
    let acc = 0
    const prodAbc = prods.map(pr => {
      acc += pr.n
      const abc = acc / totN <= 0.7 ? 'A' : acc / totN <= 0.9 ? 'B' : 'C'
      return { ...pr, abc }
    })

    // XYZ classification: coefficient of variation per product
    const PM = byMonth(ds, idx, i => F.P[i], P.length)
    const prodXyz = prodAbc.map(pr => {
      const monthly = PM[pr.k]
      const vals = Array.from(monthly).slice(p.a, p.b + 1).filter(v => v > 0)
      if (vals.length < 2) return { ...pr, xyz: 'Z', cv: 0 }
      const mean = vals.reduce((s, v) => s + v, 0) / vals.length
      const sd = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length)
      const cv = mean ? sd / mean : 1
      return { ...pr, xyz: cv < 0.5 ? 'X' : cv < 1 ? 'Y' : 'Z', cv }
    })

    // Build matrix count
    const matrix: Record<string, number> = {}
    for (const pr of prodXyz) {
      const key = pr.abc + pr.xyz
      matrix[key] = (matrix[key] || 0) + 1
    }

    const cells = ['A', 'B', 'C'].map(a => ['X', 'Y', 'Z'].map(x => ({ key: a + x, count: matrix[a + x] || 0 })))

    const ax = prodXyz.filter(p2 => p2.abc === 'A' && p2.xyz === 'X').length
    const az = prodXyz.filter(p2 => p2.abc === 'A' && p2.xyz === 'Z').length

    const find = `${prodXyz.length} SKUs clasificados. ${ax} son AX (estrella), ${az} son AZ (críticos de revisar). ${prodXyz.filter(p2 => p2.abc === 'C').length} C son candidatos a eliminar.`

    const kpis = [
      { label: 'SKUs clase A (70%)', value: String(prodXyz.filter(p2 => p2.abc === 'A').length), delta: `${pct(prodXyz.filter(p2 => p2.abc === 'A').length / (prodXyz.length || 1), 0)} de SKUs` },
      { label: 'SKUs AX (estrella)', value: String(ax), delta: 'Alta venta, estable' },
      { label: 'SKUs AZ (riesgo)', value: String(az), delta: 'Alta venta, irregular' },
      { label: 'SKUs clase C', value: String(prodXyz.filter(p2 => p2.abc === 'C').length), delta: 'Revisar eliminación' },
    ]

    const matColors: Record<string, string> = {
      AX: T.petrol, AY: T.sage, AZ: T.terra,
      BX: T.mist, BY: T.mist + 'aa', BZ: T.sand,
      CX: T.line, CY: T.line, CZ: T.line,
    }

    return { p, T, find, kpis, prodXyz, cells, matColors, P, FAM }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const { p, T, find, kpis, prodXyz, cells, matColors, P, FAM } = computed

  const getColor = (abc: string, xyz: string): string => matColors[abc + xyz] ?? T.line

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Matriz ABC-XYZ</h3>
          <p className="sub">Cantidad de SKUs por cuadrante</p>
          <div className="tw">
            <table className="mtx">
              <thead>
                <tr>
                  <th></th>
                  <th className="n">X (estable)</th>
                  <th className="n">Y (variable)</th>
                  <th className="n">Z (irregular)</th>
                </tr>
              </thead>
              <tbody>
                {['A', 'B', 'C'].map((abc, ai) => (
                  <tr key={abc}>
                    <td><b>Clase {abc}</b></td>
                    {['X', 'Y', 'Z'].map(xyz => (
                      <td key={xyz} className="n hm" style={{ background: cells[ai][['X', 'Y', 'Z'].indexOf(xyz)].count > 0 ? getColor(abc, xyz) + '33' : '' }}>
                        <b style={{ color: cells[ai][['X', 'Y', 'Z'].indexOf(xyz)].count > 0 ? getColor(abc, xyz) : T.mut }}>
                          {cells[ai][['X', 'Y', 'Z'].indexOf(xyz)].count}
                        </b>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="legend" style={{ marginTop: 12 }}>
            {['AX', 'AY', 'AZ', 'BX', 'CX'].map(key => (
              <span key={key}><i style={{ background: matColors[key] ?? T.line }}></i>{key}</span>
            ))}
          </div>
        </section>

        <section className="card">
          <h3>SKUs AX (alta venta, estable)</h3>
          <p className="sub">Prioridad máxima</p>
          <div className="tw" style={{ maxHeight: 360 }}>
            <table>
              <thead>
                <tr><th>Producto</th><th className="n">Familia</th><th className="n">Ventas</th></tr>
              </thead>
              <tbody>
                {prodXyz.filter(pr => pr.abc === 'A' && pr.xyz === 'X').slice(0, 15).map((pr, i) => (
                  <tr key={i}>
                    <td>
                      <span className="nm">{esc(P[pr.k]?.n ?? '')}</span>
                      <span className="mt">{P[pr.k]?.code ?? ''}</span>
                    </td>
                    <td className="n"><small>{FAM[P[pr.k]?.f ?? 0]?.n ?? ''}</small></td>
                    <td className="n">{usd(pr.n)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Todos los SKUs clasificados</h3>
          <p className="sub">Ordenados por ventas</p>
          <div className="tw" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="n">Familia</th>
                  <th className="n">Ventas</th>
                  <th className="n">ABC</th>
                  <th className="n">XYZ</th>
                  <th className="n">CV</th>
                </tr>
              </thead>
              <tbody>
                {prodXyz.slice(0, 50).map((pr, i) => (
                  <tr key={i}>
                    <td>{esc(P[pr.k]?.n ?? '')}</td>
                    <td className="n"><small>{FAM[P[pr.k]?.f ?? 0]?.n ?? ''}</small></td>
                    <td className="n">{usd(pr.n)}</td>
                    <td className="n"><b style={{ color: getColor(pr.abc, 'X') }}>{pr.abc}</b></td>
                    <td className="n">{pr.xyz}</td>
                    <td className="n">{(pr.cv ?? 0).toFixed(2)}</td>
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
