'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, byMonth } from '@/lib/models/aggregations'
import { getT } from '@/lib/palette'
import { usd, pct, chip, sg, esc, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'vendedores')!
const SHEET = MOD.sheets.find(s => s.id === 'cara')!

export default function CaraSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, va, vb } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RV } = rowIdx
    const { VEND, months, NM } = ds

    const VM = byMonth(ds, idx, i => RV[i], VEND.length)
    const vends = group(ds, idx, RZ, i => RV[i], true, filters)

    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    const getVend = (vi: number) => {
      const v2 = vends.find(x => x.k === vi)
      const monthly = ms.map(m => VM[vi]?.[m] || 0)
      return { vi, v: VEND[vi], data: v2, monthly }
    }

    const A = va >= 0 ? getVend(va) : null
    const B = vb >= 0 ? getVend(vb) : null

    // Comparison metrics
    const metrics = A && B && A.data && B.data ? [
      { label: 'Ventas', a: A.data.n, b: B.data.n, fmt: usd },
      { label: 'vs año ant.', a: A.data.vr, b: B.data.vr, fmt: sg },
      { label: 'Margen', a: A.data.mg, b: B.data.mg, fmt: pct },
      { label: 'Descuento', a: A.data.ds, b: B.data.ds, fmt: (v: number) => pct(v) },
      { label: 'Clientes', a: A.data.cs?.size ?? 0, b: B.data.cs?.size ?? 0, fmt: (v: number) => String(v) },
    ] : []

    const find = A && B ? `Comparación ${A.v?.n ?? '–'} vs ${B.v?.n ?? '–'}.` : 'Seleccioná dos vendedores para comparar.'

    const kpis = metrics.slice(0, 4).map(m2 => ({
      label: m2.label,
      value: m2.fmt(m2.a),
      delta: (B?.v?.n ?? '') + ': ' + m2.fmt(m2.b),
    }))

    return { p, T, find, kpis, A, B, metrics, ms, months, NM, VEND }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, va, vb])

  const compOption = useMemo((): ChartOption => {
    const { T, A, B, ms, months, NM } = computed
    if (!A || !B) return {}
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: A.v?.n ?? 'A', type: 'line', data: A.monthly, symbol: 'circle', symbolSize: 6, lineStyle: { color: T.wine, width: 2.5 }, itemStyle: { color: T.wine } },
        { name: B.v?.n ?? 'B', type: 'line', data: B.monthly, symbol: 'circle', symbolSize: 6, lineStyle: { color: T.mist, width: 2.5 }, itemStyle: { color: T.mist } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, A, B, metrics, VEND } = computed

  const setVa = (v: number) => filters.set('va', v)
  const setVb = (v: number) => filters.set('vb', v)

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Vendedor A</h3>
          <div className="tabs">
            <button type="button" className={va === -1 ? 'on' : ''} onClick={() => setVa(-1)}>–</button>
            {VEND.map((v, i) => (
              <button key={i} type="button" className={va === i ? 'on' : ''} onClick={() => setVa(i)}>{v.n}</button>
            ))}
          </div>
        </section>
        <section className="card">
          <h3>Vendedor B</h3>
          <div className="tabs">
            <button type="button" className={vb === -1 ? 'on' : ''} onClick={() => setVb(-1)}>–</button>
            {VEND.map((v, i) => (
              <button key={i} type="button" className={vb === i ? 'on' : ''} onClick={() => setVb(i)}>{v.n}</button>
            ))}
          </div>
        </section>
      </div>

      {A && B && (
        <>
          <div className="kpis">
            {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
          </div>

          <div className="grid g2" style={{ marginBottom: 16 }}>
            <section className="card">
              <h3>Evolución de ventas</h3>
              <p className="sub">{A.v?.n ?? '–'} vs {B.v?.n ?? '–'}</p>
              <div className="fig t"><div><Chart option={compOption} /></div></div>
              <div className="legend">
                <span><i className="ln" style={{ background: T.wine }}></i>{A.v?.n ?? '–'}</span>
                <span><i className="ln" style={{ background: T.mist }}></i>{B.v?.n ?? '–'}</span>
              </div>
            </section>
            <section className="card">
              <h3>Métricas comparativas</h3>
              <p className="sub">{p.lab}</p>
              <div className="tw">
                <table>
                  <thead>
                    <tr>
                      <th>Métrica</th>
                      <th className="n">{A.v?.n ?? 'A'}</th>
                      <th className="n">{B.v?.n ?? 'B'}</th>
                      <th className="n">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((m2, i) => (
                      <tr key={i}>
                        <td>{m2.label}</td>
                        <td className="n"><b>{m2.fmt(m2.a)}</b></td>
                        <td className="n">{m2.fmt(m2.b)}</td>
                        <td className={`n ${m2.a >= m2.b ? 't-up' : 't-dn'}`}>{m2.fmt(m2.a - m2.b)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </>
  )
}
