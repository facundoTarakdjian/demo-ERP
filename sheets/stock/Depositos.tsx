'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { computeUC, ZONE_TO_BRANCH } from '@/lib/models/finance'
import { computeStock } from '@/lib/models/stock'
import { getT } from '@/lib/palette'
import { usd, pct, num, esc } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, BR as BR_NAMES } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'stock')!
const SHEET = MOD.sheets.find(s => s.id === 'depositos')!

export default function DepositosSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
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
    const noteStock = z >= 0 ? `Stock del ${BR_NAMES[ZONE_TO_BRANCH[z]]}` : 'Stock consolidado de los 4 centros de distribución'
    const T = getT()
    const p = getPeriod(filters)
    const { BR } = ds

    // Aggregate stock by depot
    const brTotals = BR.map((name, bi) => {
      const items = STK.filter(x => x.sbr.length > bi)
      const val = items.reduce((s, x) => s + x.sbr[bi] * x.units * (UC[x.i] || 0), 0)
      const ideal = items.reduce((s, x) => s + x.br[bi] * x.units * (UC[x.i] || 0), 0)
      return { name, bi, val, ideal, imbalance: val - ideal }
    })

    const totVal = brTotals.reduce((s, b) => s + b.val, 0)

    // Items with high imbalance
    const imbalanced = STK.filter(x => {
      if (x.units <= 0) return false
      const maxDev = Math.max(...x.sbr.map((s, bi) => Math.abs(s - (x.br[bi] || 0))))
      return maxDev > 0.3
    }).sort((a, b) => b.val - a.val)

    const find = `Stock distribuido en ${BR.length} depósitos. Valor total: ${usd(totVal)}. ${imbalanced.length} SKUs con desbalance significativo.`

    const kpis = BR.map((name, bi) => ({
      label: name,
      value: usd(brTotals[bi]?.val ?? 0),
      delta: `${pct((brTotals[bi]?.val ?? 0) / (totVal || 1))} del total`,
    }))

    return { p, T, find, kpis, brTotals, imbalanced, totVal, BR, UC, noteStock }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const distOption = useMemo((): ChartOption => {
    const { T, brTotals } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, brTotals.map(b => b.name.replace('CD ', ''))),
      yAxis: yv(T),
      series: [
        { name: 'Real', type: 'bar', barWidth: '45%', data: brTotals.map(b => ({ value: b.val, itemStyle: { color: T.mist, borderRadius: [4, 4, 0, 0] } })) },
        { name: 'Ideal', type: 'bar', barWidth: '45%', data: brTotals.map(b => ({ value: b.ideal, itemStyle: { color: T.petrol + 'aa', borderRadius: [4, 4, 0, 0] } })) },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const imbalOption = useMemo((): ChartOption => {
    const { T, brTotals } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, brTotals.map(b => b.name.replace('CD ', ''))),
      yAxis: yv(T),
      series: [{
        type: 'bar', barWidth: '55%',
        data: brTotals.map(b => ({ value: b.imbalance, itemStyle: { color: b.imbalance >= 0 ? T.sand : T.wine, borderRadius: b.imbalance >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4] } })),
        label: { show: true, position: (b: { dataIndex: number }) => (brTotals[b.dataIndex]?.imbalance ?? 0) >= 0 ? 'top' : 'bottom', formatter: (q: { value: number }) => usd(q.value), color: T.ink, fontSize: 10 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, imbalanced, brTotals, totVal, noteStock } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={noteStock} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Stock por depósito</h3>
          <p className="sub">Real vs distribución ideal</p>
          <div className="fig t"><div><Chart option={distOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.mist }}></i>Real</span>
            <span><i style={{ background: T.petrol + 'aa' }}></i>Ideal</span>
          </div>
        </section>
        <section className="card">
          <h3>Desbalance por depósito</h3>
          <p className="sub">Exceso (+) o déficit (-) vs distribución ideal</p>
          <div className="fig t"><div><Chart option={imbalOption} /></div></div>
        </section>
      </div>

      {imbalanced.length > 0 && (
        <div className="grid" style={{ marginBottom: 16 }}>
          <section className="card">
            <h3>SKUs con desbalance</h3>
            <p className="sub">{imbalanced.length} productos con distribución desigual entre depósitos</p>
            <div className="tw" style={{ maxHeight: 400 }}>
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th className="n">Valor total</th>
                    {ds.BR.map((br, bi) => <th key={bi} className="n">{br.replace('CD ', '')}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {imbalanced.slice(0, 20).map((x, i) => (
                    <tr key={i}>
                      <td>
                        <span className="nm">{esc(x.p.n)}</span>
                        <span className="mt">{x.p.code}</span>
                      </td>
                      <td className="n">{usd(x.val)}</td>
                      {ds.BR.map((_, bi) => (
                        <td key={bi} className="n">{pct(x.sbr[bi] ?? 0)}<br /><small className="mut">{pct(x.br[bi] ?? 0)}</small></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
