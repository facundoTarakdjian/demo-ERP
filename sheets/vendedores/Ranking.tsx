'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, sum } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, num, esc } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'vendedores')!
const SHEET = MOD.sheets.find(s => s.id === 'ranking')!

export default function RankingSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, rk } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RV } = rowIdx
    const { VEND, facts: F } = ds

    const vends = group(ds, idx, RZ, i => RV[i], true, filters)

    const sorted = [...vends].sort((a, b) => {
      if (rk === 'mg') return b.mg - a.mg
      if (rk === 'at') return (b.at || 0) - (a.at || 0)
      if (rk === 'vr') return (b.vr || 0) - (a.vr || 0)
      if (rk === 'cli') return (b.cs?.size ?? 0) - (a.cs?.size ?? 0)
      return b.n - a.n // default: 'n'
    })

    const totN = vends.reduce((s, v) => s + v.n, 0)
    const best = sorted[0]
    const find = `${vends.length} vendedores. Líder: ${best ? (VEND[best.k]?.n ?? '') : '–'} con ${best ? usd(best.n) : '–'}.`

    const kpis = vends.slice(0, 6).map((v2, i) => {
      const rnk = sorted.findIndex(s => s.k === v2.k) + 1
      return {
        label: VEND[v2.k]?.n ?? '',
        value: rk === 'mg' ? pct(v2.mg) : rk === 'at' ? pct(v2.at || 0) : usd(v2.n),
        delta: `#${rnk} · ${chip(v2.vr)}`,
      }
    })

    return { p, T, find, kpis, sorted, vends, totN, VEND }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, rk])

  const rkOption = useMemo((): ChartOption => {
    const { T, sorted, VEND, totN } = computed
    const top = sorted.slice(0, 10)
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 100 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => usd(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: ycat(T, top.map(v => VEND[v.k]?.n ?? '')),
      series: [
        { name: 'Ventas netas', type: 'bar', barWidth: '45%', data: top.map(v => ({ value: v.n, itemStyle: { color: T.wine, borderRadius: [0, 4, 4, 0] } })), label: { show: true, position: 'right', formatter: (q: { value: number }) => usd(q.value), color: T.ink, fontSize: 11 } },
        { name: 'Año anterior', type: 'bar', barWidth: '45%', data: top.map(v => ({ value: v.pn, itemStyle: { color: T.mist + 'aa', borderRadius: [0, 4, 4, 0] } })) },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, sorted, VEND, totN } = computed

  const setRk = (v: string) => filters.set('rk', v)

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="row" style={{ marginBottom: 8 }}>
            <h3>Ranking</h3>
            <div className="tabs">
              {[{ k: 'n', t: 'Ventas' }, { k: 'mg', t: 'Margen' }, { k: 'at', t: 'Cumpl.' }, { k: 'vr', t: 'Crec.' }, { k: 'cli', t: 'Clientes' }].map(o => (
                <button key={o.k} type="button" className={rk === o.k ? 'on' : ''} onClick={() => setRk(o.k)}>{o.t}</button>
              ))}
            </div>
          </div>
          <div className="fig t"><div><Chart option={rkOption} /></div></div>
        </section>
        <section className="card">
          <h3>Tabla de ranking</h3>
          <p className="sub">{p.lab}</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Vendedor</th>
                  <th className="n">Ventas</th>
                  <th className="n">vs {p.py}</th>
                  <th className="n">Margen</th>
                  <th className="n">Cumpl.</th>
                  <th className="n">Clientes</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((v2, i) => (
                  <tr key={i}>
                    <td><b>{i + 1}</b></td>
                    <td>{esc(VEND[v2.k]?.n ?? '')}</td>
                    <td className="n">{usd(v2.n)}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: isFinite(v2.vr) ? chip(v2.vr) : '–' }} />
                    <td className="n">{pct(v2.mg)}</td>
                    <td className="n">{isFinite(v2.at) ? pct(v2.at, 0) : '–'}</td>
                    <td className="n">{v2.cs?.size ?? 0}</td>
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
