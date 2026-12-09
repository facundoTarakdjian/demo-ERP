'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, computeMonthly, group, sum, byMonth } from '@/lib/models/aggregations'
import { forecast } from '@/lib/models/forecast'
import { BADJ } from '@/lib/models/period'
import { getT, heat } from '@/lib/palette'
import { usd, pct, chip, axp, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, ZONES, CH } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'ventas')!
const SHEET = MOD.sheets.find(s => s.id === 'presupuesto')!

export default function PresupuestoSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const MT = computeMonthly(ds, idx, rowIdx.RZ)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RC, RL } = rowIdx
    const { facts: F, months, NM, LN } = ds

    const yEnd = p.a + 11
    const open = p.b < yEnd

    const fcT = open ? forecast(MT.N, p.b, yEnd - p.b) : []
    const real = sum(MT.N, p.a, p.b)
    const bud = sum(MT.B, p.a, p.b)
    const budY = sum(MT.B, p.a, yEnd)
    const proj = real + fcT.reduce((s, f) => s + f.v, 0)

    // Line monthly by zone (for budget calc per line)
    const LM = byMonth(ds, idx, i => RL[i], LN.length)
    const LB: Float64Array[] = [...Array(LN.length)].map(() => new Float64Array(NM + 1))
    for (const i of idx) {
      const m = F.M[i]
      if (m + 12 <= NM) LB[RL[i]][m + 12] += F.N[i] * (1 + ds.ZT[RZ[i]] + BADJ(m + 12))
    }

    const lr = LN.map((l, li) => {
      const r = sum(LM[li], p.a, p.b)
      const bb = sum(LB[li], p.a, p.b)
      const bby = sum(LB[li], p.a, yEnd)
      const f = open ? forecast(LM[li], p.b, yEnd - p.b).reduce((s, x) => s + x.v, 0) : 0
      return { l, r, bb, by: bby, pr: r + f }
    })

    // Zone × Channel matrix
    const g = group(ds, idx, RZ, i => RZ[i] * 10 + RC[i], false, filters)
    const gm = new Map(g.map(o => [o.k, o]))

    const find = open
      ? `Al cierre de noviembre se cumplió el <em>${pct(real / bud)}</em> del presupuesto acumulado. Con diciembre pronosticado, el año cerraría en <em>${usd(proj)}</em>, ${pct(proj / budY)} del presupuesto anual.`
      : `${y} cerró en <em>${usd(real)}</em>, ${pct(real / bud)} del presupuesto anual.`

    const kpis = [
      { label: 'Real acumulado', value: usd(real), delta: `<span>${p.lab}</span>` },
      { label: 'Presupuesto acumulado', value: usd(bud), delta: chip(real / bud - 1) + ' desvío' },
      { label: 'Cumplimiento', value: pct(real / bud), delta: '' },
      { label: 'Pronóstico del resto del año', value: usd(proj - real), delta: open ? '<span>diciembre</span>' : '<span>año cerrado</span>' },
      { label: 'Cierre proyectado', value: usd(proj), delta: chip(proj / budY - 1) + ' vs ppto anual' },
      { label: 'Presupuesto anual', value: usd(budY), delta: '' },
    ]

    // Chart data
    const ms: number[] = []
    for (let m = p.a; m <= yEnd; m++) ms.push(m)
    let r = 0, bb = 0
    const R: (number | null)[] = [], B: number[] = [], PR: (number | null)[] = []
    ms.forEach(m => {
      bb += MT.B[m]; B.push(bb)
      if (m <= p.b) {
        r += MT.N[m]; R.push(r); PR.push(m === p.b ? r : null)
      } else {
        R.push(null)
        const f = fcT.find(x => x.m === m)
        r += f ? f.v : 0; PR.push(r)
      }
    })

    const mm: number[] = []
    for (let m = p.a; m <= p.b; m++) mm.push(m)

    return {
      p, T, find, kpis, lr, gm, real, bud, budY, proj, open,
      ms, R, B, PR, mm, MT, months, NM,
      ZONES, CH,
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const cuOption = useMemo((): ChartOption => {
    const { T, ms, R, B, PR, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: 'Real acumulado', type: 'line', data: R, symbol: 'circle', symbolSize: 6, lineStyle: { color: T.petrol, width: 3 }, itemStyle: { color: T.petrol }, areaStyle: { color: T.petrol + '1c' } },
        { name: 'Presupuesto acumulado', type: 'line', data: B, symbol: 'none', lineStyle: { color: T.terra, width: 2.5 } },
        { name: 'Proyección', type: 'line', data: PR, symbol: 'circle', symbolSize: 7, lineStyle: { color: T.petrol, width: 2.5, type: [6, 4] }, itemStyle: { color: T.panel, borderColor: T.petrol, borderWidth: 2 } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const cmOption = useMemo((): ChartOption => {
    const { T, mm, MT, months } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: xc(T, mm.map(m => months[m].mes)),
      yAxis: yv(T, axp, { min: 0.6 }),
      series: [{
        type: 'bar',
        data: mm.map(m => ({ value: MT.N[m] / MT.B[m], itemStyle: { color: MT.N[m] >= MT.B[m] ? T.petrol : T.terra, borderRadius: [4, 4, 0, 0] } })),
        barWidth: '55%',
        label: { show: true, position: 'top', formatter: (q: { value: number }) => pct(q.value, 0), color: T.ink, fontSize: 10 },
        markLine: { silent: true, symbol: 'none', data: [{ yAxis: 1 }], lineStyle: { color: T.ink }, label: { show: false } },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, lr, gm, open } = computed

  const cellBg = (zi: number, ci: number) => {
    const o = gm.get(zi * 10 + ci)
    if (!o || !o.b) return ''
    return heat(T, (o.at - 0.85) / 0.3)
  }

  const cellVal = (zi: number, ci: number) => {
    const o = gm.get(zi * 10 + ci)
    if (!o || !o.b) return '–'
    return pct(o.at, 0)
  }

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Acumulado del año contra presupuesto</h3>
          <p className="sub">Línea punteada: cierre proyectado</p>
          <div className="fig t"><div><Chart option={cuOption} /></div></div>
          <div className="legend">
            <span><i className="ln" style={{ background: T.petrol }}></i>Real acumulado</span>
            <span><i className="ln" style={{ background: T.terra }}></i>Presupuesto acumulado</span>
            <span><i className="ln" style={{ background: T.petrol }}></i>Proyección</span>
          </div>
        </section>
        <section className="card">
          <h3>Cumplimiento mensual</h3>
          <p className="sub">Real sobre presupuesto de cada mes</p>
          <div className="fig t"><div><Chart option={cmOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Cumplimiento por zona y canal</h3>
          <p className="sub">Cada celda: real sobre presupuesto del período</p>
          <div className="tw">
            <table className="mtx">
              <thead>
                <tr>
                  <th>Zona</th>
                  {CH.map((c, i) => <th key={i} className="n">{c}</th>)}
                  <th className="n">Total</th>
                </tr>
              </thead>
              <tbody>
                {ZONES.map((z, zi) => {
                  const tot = gm.get(zi * 100) // won't exist, so we compute via all channels
                  const zGroup = Array.from({ length: CH.length }, (_, ci) => gm.get(zi * 10 + ci)).filter(Boolean)
                  const zn = zGroup.reduce((s, o) => s + (o?.n ?? 0), 0)
                  const zb = zGroup.reduce((s, o) => s + (o?.b ?? 0), 0)
                  return (
                    <tr key={zi}>
                      <td><b>{z}</b></td>
                      {CH.map((_, ci) => {
                        const bg = cellBg(zi, ci)
                        const val = cellVal(zi, ci)
                        return val === '–'
                          ? <td key={ci} className="n mut">–</td>
                          : <td key={ci} className="n hm" style={{ background: bg }}>{val}</td>
                      })}
                      <td className="n"><b>{zb > 0 ? pct(zn / zb, 0) : '–'}</b></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Cierre proyectado por línea</h3>
          <p className="sub">Real acumulado más el pronóstico de los meses que faltan</p>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Línea</th>
                  <th className="n">Real</th>
                  <th className="n">Presupuesto</th>
                  <th className="n">Cumpl.</th>
                  <th className="n">Cierre proyectado</th>
                  <th className="n">Ppto anual</th>
                  <th className="n">Cierre vs ppto</th>
                </tr>
              </thead>
              <tbody>
                {lr.map((x, i) => (
                  <tr key={i}>
                    <td><b>{x.l}</b></td>
                    <td className="n">{usd(x.r)}</td>
                    <td className="n">{usd(x.bb)}</td>
                    <td className={`n ${x.r >= x.bb ? 't-up' : 't-dn'}`}>{pct(x.r / x.bb)}</td>
                    <td className="n">{usd(x.pr)}</td>
                    <td className="n">{usd(x.by)}</td>
                    <td className="n">
                      <span className="track" style={{ display: 'inline-block', width: 72, height: 8, verticalAlign: 'middle', marginRight: 8 }}>
                        <span className="fill" style={{ width: `${Math.min(100, x.pr / x.by / 1.3 * 100)}%`, '--c': x.pr >= x.by ? 'var(--petrol)' : 'var(--terra)' } as React.CSSProperties}></span>
                        <span className="tick" style={{ left: `${100 / 1.3}%` }}></span>
                      </span>
                      <span className={`num-s ${x.pr >= x.by ? 't-up' : 't-dn'}`}>{pct(x.pr / x.by, 0)}</span>
                    </td>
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
