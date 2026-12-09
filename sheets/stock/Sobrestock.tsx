'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { computeUC, ZONE_TO_BRANCH } from '@/lib/models/finance'
import { computeStock } from '@/lib/models/stock'
import { getT } from '@/lib/palette'
import { usd, pct, num, esc } from '@/lib/format'
import { tip, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, BR } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'stock')!
const SHEET = MOD.sheets.find(s => s.id === 'sobrestock')!

export default function SobrestockSheet() {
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
    const { FAM } = ds

    const sobrestock = STK.filter(x => x.st === 3)
    const sinMov = STK.filter(x => x.st === 4)

    const totValSob = sobrestock.reduce((s, x) => s + x.val, 0)
    const totValMuerto = sinMov.reduce((s, x) => s + x.val, 0)

    // Excess value: cover > 70d, so excess = (cover - 60) * daily * unit_cost
    const totalExceso = sobrestock.reduce((s, x) => s + Math.max(0, (x.cover - 60) * x.daily * (UC[x.i] || 0)), 0)

    // By family
    const famSob = FAM.map((f, fi) => {
      const items = sobrestock.filter(x => x.p.f === fi)
      const dead = sinMov.filter(x => x.p.f === fi)
      return { name: f.n, fi, count: items.length, val: items.reduce((s, x) => s + x.val, 0), dead: dead.length, deadVal: dead.reduce((s, x) => s + x.val, 0) }
    }).filter(r => r.count + r.dead > 0).sort((a, b) => b.val + b.deadVal - (a.val + a.deadVal))

    const find = `${sobrestock.length} SKUs en sobrestock (${usd(totValSob)}). ${sinMov.length} sin movimiento (${usd(totValMuerto)}). Capital liberalable: ${usd(totalExceso)}.`

    const kpis = [
      { label: 'SKUs sobrestock', value: String(sobrestock.length), delta: `${usd(totValSob)} capital` },
      { label: 'Sin movimiento', value: String(sinMov.length), delta: `${usd(totValMuerto)} inmovilizado` },
      { label: 'Capital excedente', value: usd(totalExceso), delta: 'potencial de liberación' },
      { label: 'Cobertura promedio', value: `${num(Math.round(sobrestock.reduce((s, x) => s + x.cover, 0) / (sobrestock.length || 1)))}d`, delta: 'sobrestock' },
    ]

    return { p, T, find, kpis, sobrestock, sinMov, famSob, totValSob, totValMuerto, noteStock }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const famOption = useMemo((): ChartOption => {
    const { T, famSob } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 130 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => usd(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: famSob.map(f => f.name), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [
        { name: 'Sobrestock', type: 'bar', stack: 's', data: famSob.map(f => f.val), itemStyle: { color: T.sand } },
        { name: 'Sin movimiento', type: 'bar', stack: 's', data: famSob.map(f => f.deadVal), itemStyle: { color: T.mist } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, sobrestock, sinMov, noteStock } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={noteStock} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Capital inmovilizado por familia</h3>
          <p className="sub">Sobrestock y sin movimiento</p>
          <div className="fig t"><div><Chart option={famOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.sand }}></i>Sobrestock</span>
            <span><i style={{ background: T.mist }}></i>Sin movimiento</span>
          </div>
        </section>
        <section className="card">
          <h3>SKUs en sobrestock</h3>
          <p className="sub">Ordenados por valor</p>
          <div className="tw" style={{ maxHeight: 400 }}>
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th className="n">Stock</th>
                  <th className="n">Cobertura</th>
                  <th className="n">Valor</th>
                </tr>
              </thead>
              <tbody>
                {sobrestock.sort((a, b) => b.val - a.val).slice(0, 15).map((x, i) => (
                  <tr key={i}>
                    <td>
                      <span className="nm">{esc(x.p.n)}</span>
                      <span className="mt">{x.p.code}</span>
                    </td>
                    <td className="n">{num(x.units)}</td>
                    <td className="n">{isFinite(x.cover) ? `${num(Math.round(x.cover))}d` : '∞'}</td>
                    <td className="n">{usd(x.val)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {sinMov.length > 0 && (
        <div className="grid" style={{ marginBottom: 16 }}>
          <section className="card">
            <h3>Sin movimiento</h3>
            <p className="sub">{sinMov.length} SKUs sin ventas en el período</p>
            <div className="tw" style={{ maxHeight: 360 }}>
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th className="n">Stock</th>
                    <th className="n">Valor</th>
                    <th className="n">Última venta (mes)</th>
                  </tr>
                </thead>
                <tbody>
                  {sinMov.sort((a, b) => b.val - a.val).slice(0, 20).map((x, i) => (
                    <tr key={i}>
                      <td>{esc(x.p.n)}</td>
                      <td className="n">{num(x.units)}</td>
                      <td className="n">{usd(x.val)}</td>
                      <td className="n">{x.last >= 0 ? `Mes ${x.last + 1}` : '–'}</td>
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
