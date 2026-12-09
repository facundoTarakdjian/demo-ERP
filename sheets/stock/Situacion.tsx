'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { computeUC, ZONE_TO_BRANCH } from '@/lib/models/finance'
import { computeStock } from '@/lib/models/stock'
import { getT, LC } from '@/lib/palette'
import { usd, pct, num, esc } from '@/lib/format'
import { tip, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, BR } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'stock')!
const SHEET = MOD.sheets.find(s => s.id === 'situacion')!

const STN = ['Quiebre', 'Stock bajo', 'OK', 'Sobrestock', 'Sin movimiento']
const STC: Record<number, string> = { 0: 'wine', 1: 'terra', 2: 'petrol', 3: 'sand', 4: 'mist' }

export default function SituacionSheet() {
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
    const noteStock = z >= 0 ? `Stock del ${BR[ZONE_TO_BRANCH[z]]}` : 'Stock consolidado de los 4 centros de distribución'
    const T = getT()
    const p = getPeriod(filters)

    const totVal = STK.reduce((s, x) => s + x.val, 0)
    const bySt: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }
    const byStVal: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 }
    STK.forEach(x => { bySt[x.st]++; byStVal[x.st] += x.val })

    const quiebres = STK.filter(x => x.st === 0).length
    const bajoDB = STK.filter(x => x.st === 1).length

    const find = `${STK.length} SKUs analizados. Valor total: ${usd(totVal)}. ${quiebres} en quiebre, ${bajoDB} con stock bajo.`

    const kpis = [
      { label: 'Valor total inventario', value: usd(totVal), delta: `${STK.length} SKUs` },
      { label: 'En quiebre', value: String(quiebres), delta: `${usd(byStVal[0])} en riesgo` },
      { label: 'Stock bajo', value: String(bajoDB), delta: 'requieren reposición pronto' },
      { label: 'Sobrestock', value: String(bySt[3]), delta: `${usd(byStVal[3])} capital inmovilizado` },
      { label: 'Sin movimiento', value: String(bySt[4]), delta: `${usd(byStVal[4])} en inventario muerto` },
      { label: 'OK', value: String(bySt[2]), delta: `${pct(bySt[2] / (STK.length || 1), 0)} de los SKUs` },
    ]

    return { p, T, find, kpis, STK, bySt, byStVal, totVal, noteStock }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const pieOption = useMemo((): ChartOption => {
    const { T, bySt } = computed
    const stColors: Record<number, string> = { 0: T.wine, 1: T.terra, 2: T.petrol, 3: T.sand, 4: T.mist }
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      tooltip: { ...tip(T), trigger: 'item' },
      series: [{
        type: 'pie', radius: ['35%', '65%'],
        data: STN.map((n2, i) => ({ name: n2, value: bySt[i] || 0, itemStyle: { color: stColors[i] } })),
        itemStyle: { borderRadius: 4, borderWidth: 2, borderColor: T.panel },
        label: { formatter: (q: { name: string; value: number; percent: number }) => `${q.name}\n${q.value}`, fontSize: 11, color: T.ink },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const valOption = useMemo((): ChartOption => {
    const { T, byStVal } = computed
    const stColors: Record<number, string> = { 0: T.wine, 1: T.terra, 2: T.petrol, 3: T.sand, 4: T.mist }
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: { type: 'category', data: STN, axisLabel: { color: T.mut, fontSize: 11 }, axisLine: { lineStyle: { color: T.line } }, axisTick: { show: false } },
      yAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => usd(v) }, splitLine: { lineStyle: { color: T.grid } } },
      series: [{
        type: 'bar', barWidth: '60%',
        data: STN.map((_, i) => ({ value: byStVal[i] || 0, itemStyle: { color: stColors[i], borderRadius: [4, 4, 0, 0] } })),
        label: { show: true, position: 'top', formatter: (q: { value: number }) => q.value > 0 ? usd(q.value) : '', color: T.ink, fontSize: 10 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, STK, noteStock } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={noteStock} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>SKUs por situación</h3>
          <p className="sub">Distribución de inventario</p>
          <div className="fig t"><div><Chart option={pieOption} /></div></div>
        </section>
        <section className="card">
          <h3>Valor por situación</h3>
          <p className="sub">Capital inmovilizado por categoría</p>
          <div className="fig t"><div><Chart option={valOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Inventario por situación</h3>
          <p className="sub">SKUs con quiebre o stock bajo</p>
          <div className="tw" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th className="n">Situación</th>
                  <th className="n">Stock</th>
                  <th className="n">Cobertura</th>
                  <th className="n">Valor</th>
                  <th className="n">Recomendación</th>
                </tr>
              </thead>
              <tbody>
                {STK.filter(x => x.st <= 1).slice(0, 30).map((x, i) => (
                  <tr key={i}>
                    <td>
                      <span className="nm">{esc(x.p.n)}</span>
                      <span className="mt">{x.p.code}</span>
                    </td>
                    <td className="n">
                      <span className="tag" style={{ color: `var(--${STC[x.st]})`, background: `var(--${STC[x.st]})22` }}>{STN[x.st]}</span>
                    </td>
                    <td className="n">{num(x.units)}</td>
                    <td className="n">{isFinite(x.cover) ? `${num(Math.round(x.cover))}d` : '∞'}</td>
                    <td className="n">{usd(x.val)}</td>
                    <td className="n"><small>{x.rs}</small></td>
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
