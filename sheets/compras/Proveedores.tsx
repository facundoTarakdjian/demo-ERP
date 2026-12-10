'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, sum } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT, heat } from '@/lib/palette'
import { usd, pct, num, chip, esc } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'compras')!
const SHEET = MOD.sheets.find(s => s.id === 'proveedores')!

export default function ProveedoresSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const { RZ, RC, RV, RL, RF } = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, RZ, RC, RV, RL)
    const hasScope = z >= 0 || ch >= 0 || vend >= 0 || line >= 0
    const PURF = computePURF(ds, RF)
    const baseFIN = computeFinancials(ds, RF, PURF)
    const FIN = hasScope ? computeScopedFIN(ds, idx, baseFIN) : baseFIN
    const scopeNote = hasScope ? 'Compras proporcionales al alcance de ventas seleccionado' : ''
    // Prorate PURF per family by FIN ratio
    const purRatio = baseFIN.N.map((v, m) => v > 0 ? FIN.N[m] / v : 0)
    const scopedPURF = hasScope ? PURF.map(a => a.map((v, m) => v * (purRatio[m] ?? 0))) : PURF
    const T = getT()
    const p = getPeriod(filters)
    const { FAM, SUP } = ds

    // Map family → supplier
    const supPur = SUP.map((s2, si) => {
      const famIds = FAM.map((f, fi) => f.sup === si ? fi : -1).filter(fi => fi >= 0)
      const v = famIds.reduce((s3, fi) => s3 + sum(scopedPURF[fi], p.a, p.b), 0)
      const pv = famIds.reduce((s3, fi) => s3 + sum(scopedPURF[fi], p.pa, p.pb), 0)
      return { s2, si, v, pv }
    }).filter(r => r.v > 0).sort((a, b) => b.v - a.v)

    const totV = supPur.reduce((s3, r) => s3 + r.v, 0)
    const avgOtif = supPur.length ? SUP.filter((_, i) => supPur.some(r => r.si === i)).reduce((s3, s2) => s3 + s2.otif, 0) / supPur.length : 0
    const find = `${supPur.length} proveedores activos. OTIF promedio: ${pct(avgOtif)}. Compras totales: ${usd(totV)}.`

    const kpis = [
      { label: 'Proveedores activos', value: String(supPur.length), delta: '' },
      { label: 'OTIF promedio', value: pct(avgOtif), delta: '' },
      { label: 'Mayor proveedor', value: supPur[0] ? usd(supPur[0].v) : '–', delta: supPur[0] ? esc(supPur[0].s2.n) : '' },
      { label: 'Concentración (top 3)', value: pct(supPur.slice(0, 3).reduce((s3, r) => s3 + r.v, 0) / (totV || 1)), delta: '' },
    ]

    return { p, T, find, kpis, supPur, totV, SUP, scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const otifOption = useMemo((): ChartOption => {
    const { T, supPur } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 120 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: supPur.map(r => r.s2.n), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [{
        type: 'bar', barWidth: '55%',
        data: supPur.map(r => ({ value: r.s2.otif, itemStyle: { color: r.s2.otif >= 0.9 ? T.petrol : r.s2.otif >= 0.75 ? T.sand : T.wine, borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: 'right', formatter: (q: { value: number }) => pct(q.value), color: T.ink, fontSize: 11 },
        markLine: { silent: true, symbol: 'none', data: [{ xAxis: 0.9 }], lineStyle: { color: T.terra, type: 'dashed' as const }, label: { show: false } },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const riskOption = useMemo((): ChartOption => {
    const { T, supPur, SUP } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: {
        ...tip(T), trigger: 'item',
        formatter: (q: { data: { name: string; x: number; y: number; v: number } }) =>
          `${esc(q.data.name)}<br>OTIF: ${pct(q.data.x)}<br>Lead time: ${num(q.data.y)} días<br>Compras: ${usd(q.data.v)}`,
      },
      xAxis: { type: 'value', min: 0.5, max: 1, name: 'OTIF', nameTextStyle: { color: T.mut, fontSize: 10 }, axisLabel: { color: T.mut, formatter: (v: number) => pct(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'value', name: 'Lead time (días)', nameTextStyle: { color: T.mut, fontSize: 10 }, axisLabel: { color: T.mut, formatter: (v: number) => `${v}d` }, splitLine: { lineStyle: { color: T.grid } } },
      series: [{
        type: 'scatter',
        data: supPur.map(r => ({ name: r.s2.n, x: r.s2.otif, y: r.s2.lead, v: r.v })),
        symbolSize: (d: { v: number }) => Math.max(10, Math.min(40, Math.sqrt(d.v / 5000))),
        encode: { x: 'x', y: 'y' },
        itemStyle: { color: (p: { data: { x: number } }) => p.data.x >= 0.9 ? T.petrol : p.data.x >= 0.75 ? T.sand : T.wine, opacity: 0.8 },
        label: { show: true, formatter: (q: { data: { name: string } }) => q.data.name, fontSize: 10, color: T.ink, position: 'top' },
        markLine: {
          silent: true, symbol: 'none',
          data: [{ xAxis: 0.9 }],
          lineStyle: { color: T.terra, type: 'dashed' as const, width: 1.5 },
          label: { show: true, formatter: 'OTIF 90%', color: T.terra, fontSize: 10 },
        },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, supPur, totV, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>OTIF por proveedor</h3>
          <p className="sub">On Time In Full – calidad de entrega</p>
          <div className="fig t"><div><Chart option={otifOption} /></div></div>
        </section>
        <section className="card">
          <h3>Desempeño de proveedores</h3>
          <p className="sub">{p.lab}</p>
          <div className="tw" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>Proveedor</th>
                  <th className="n">Compras</th>
                  <th className="n">Participación</th>
                  <th className="n">vs {p.py}</th>
                  <th className="n">OTIF</th>
                  <th className="n">Lead time</th>
                  <th className="n">Plazo pago</th>
                </tr>
              </thead>
              <tbody>
                {supPur.map((r, i) => (
                  <tr key={i}>
                    <td>{esc(r.s2.n)}</td>
                    <td className="n">{usd(r.v)}</td>
                    <td className="n">{pct(r.v / (totV || 1))}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: r.pv ? chip(r.v / r.pv - 1) : '–' }} />
                    <td className="n" style={{ background: heat(T, (r.s2.otif - 0.6) / 0.4) }}>{pct(r.s2.otif)}</td>
                    <td className="n">{num(r.s2.lead)} días</td>
                    <td className="n">{num(r.s2.pago)} días</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Mapa de riesgo: OTIF vs Lead time</h3>
          <p className="sub">Tamaño de burbuja proporcional al volumen de compras — cuadrante superior izquierdo = mayor riesgo</p>
          <div className="fig t"><div><Chart option={riskOption} style={{ height: '340px' }} /></div></div>
        </section>
      </div>
    </>
  )
}
