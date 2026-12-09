'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, computeMonthly, group, sum } from '@/lib/models/aggregations'
import { computeFinancials, computePURF } from '@/lib/models/finance'
import { getT, LC } from '@/lib/palette'
import { usd, pct, sg, chip, num, nf, ax, axp, spark, esc, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, CH } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'ventas')!
const SHEET = MOD.sheets.find(s => s.id === 'resumen')!

export default function ResumenSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, vm } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const MT = computeMonthly(ds, idx, rowIdx.RZ)
    const PURF = computePURF(ds, rowIdx.RF)
    const FIN = computeFinancials(ds, rowIdx.RF, PURF)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RC, RB, RL, RF } = rowIdx
    const { facts: F, CL, P, FAM, months, NM } = ds

    const s = (a: ArrayLike<number>) => sum(a, p.a, p.b)
    const sp = (a: ArrayLike<number>) => sum(a, p.pa, p.pb)

    const n = s(MT.N), pn = sp(MT.N), b = s(MT.B), q = s(MT.Q), pq = sp(MT.Q)
    const g = s(MT.G), pg = sp(MT.G), k = s(MT.K), pk = sp(MT.K)
    const cm = s(MT.A), pcm = sp(MT.A)

    const chs = group(ds, idx, RZ, i => RC[i], false, filters).sort((a, c) => c.n - a.n)
    const brs = group(ds, idx, RZ, i => RB[i], false, filters)
    const cls = group(ds, idx, RZ, i => F.C[i], false, filters).sort((a, c) => c.n - a.n)
    const prs = group(ds, idx, RZ, i => F.P[i], false, filters).sort((a, c) => c.n - a.n)

    let acc = 0, n80 = 0
    for (const c of cls) { acc += c.n; n80++; if (acc >= 0.8 * n) break }

    const find = `Ventas por <em>${usd(n)}</em>, ${sg(n / pn - 1)} contra ${p.py} y ${pct(n / b)} del presupuesto. ${n80} clientes explican el 80% de la facturación.`

    const rng = (a: ArrayLike<number>) => Array.from(a).slice(p.a, p.b + 1)

    const kpis = [
      { label: 'Ventas netas', value: usd(n), delta: chip(n / pn - 1) + ' vs ' + p.py, sparkHtml: spark(rng(MT.N), T.terra) },
      { label: 'Cumplimiento de presupuesto', value: pct(n / b), delta: chip(n / b - 1) + ` <span>ppto ${usd(b)}</span>` },
      { label: 'Unidades vendidas', value: q >= 1e6 ? nf(1).format(q / 1e6) + ' <small>M</small>' : num(q), delta: chip(q / pq - 1) + ' vs ' + p.py, sparkHtml: spark(rng(MT.Q), T.sage) },
      { label: 'Ticket mensual por cliente', value: usd(n / cm), delta: chip((n / cm) / (pn / pcm) - 1) + ' vs ' + p.py },
      { label: 'Descuento promedio', value: pct((g - n) / g), delta: chip((g - n) / g - (pg - pn) / pg, true, true) + ' vs ' + p.py },
      { label: 'Margen bruto', value: pct((n - k) / n), delta: chip((n - k) / n - (pn - pk) / pn, false, true) + ' vs ' + p.py },
    ]

    // Rows for channel bars
    const chRows = chs.map(c => ({
      name: CH[c.k],
      pct: pct(c.n / n),
      barW: c.n / (chs[0]?.n || 1) * 100,
      value: usd(c.n),
      chipHtml: chip(c.vr),
    }))

    // Top clients table
    const topC = cls.slice(0, 15).map(c => {
      const cl = CL[c.k]
      return { cl, n: usd(c.n), vr: chip(c.vr), shr: pct(c.n / n), barW: c.n / (cls[0]?.n || 1) * 100, mg: pct(c.mg) }
    })

    // Top products table
    const topP = prs.slice(0, 15).map(c => {
      const pr = P[c.k]
      return { pr, fam: FAM[pr.f].n, n: usd(c.n), vr: chip(c.vr), q: num(c.q), mg: pct(c.mg) }
    })

    // Chart data
    const pm = months.slice(p.a, p.b + 1).map(m => m.mes)
    const cu = (a: ArrayLike<number>, o: number) => { let t = 0; return Array.from(a).slice(o, o + p.n).map(v => (t += v)) }
    const R = vm === 'mes' ? rng(MT.N) : cu(MT.N, p.a)
    const Bu = vm === 'mes' ? rng(MT.B) : cu(MT.B, p.a)
    const PY = vm === 'mes' ? Array.from(MT.N).slice(p.pa, p.pb + 1) : cu(MT.N, p.pa)

    const bm = ds.BR.map((_, i) => brs.find(x => x.k === i) || { n: 0, pn: 0 })

    const top60 = cls.slice(0, 60)
    let c2 = 0
    const pareto = top60.map(c => ({ v: c.n, cum: (c2 += c.n) / n, name: CL[c.k].n, inTop: false }))
    pareto.forEach((x, i) => { x.inTop = i < n80 })

    return {
      p, T, n, pn, b, n80, cls, find, kpis, chRows, topC, topP,
      pm, R, Bu, PY, bm, pareto, n80Count: n80,
      LC: LC(T),
      BR: ds.BR,
      NM,
      months,
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const evOption = useMemo((): ChartOption => {
    const { T, p, pm, R, Bu, PY } = computed
    return {
      ...{ animationDuration: 700, animationEasing: 'cubicOut', textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, pm),
      yAxis: yv(T),
      series: [
        {
          name: 'Real', type: 'bar', data: R.map((v, i) => ({ value: v, itemStyle: { color: v >= Bu[i] ? T.petrol : T.petrol + 'a6', borderRadius: [5, 5, 0, 0] } })),
          barWidth: '56%',
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          label: { show: vm === 'mes', position: 'insideTop', formatter: ((q: any) => ax(q.value)) as any, color: '#fff', fontSize: 10 },
        },
        { name: 'Presupuesto', type: 'line', data: Bu, symbol: 'circle', symbolSize: 6, lineStyle: { color: T.terra, width: 2.5 }, itemStyle: { color: T.terra } },
        { name: String(p.py), type: 'line', data: PY, symbol: 'none', lineStyle: { color: T.graph, width: 2, type: [4, 4] } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed, vm])

  const brcOption = useMemo((): ChartOption => {
    const { T, bm, BR } = computed
    return {
      ...{ animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, BR.map(x => x.replace('CD ', '')), { axisLabel: { color: T.mut, fontSize: 11, interval: 0 } }),
      yAxis: yv(T),
      series: [
        { name: String(computed.p.py + 1), type: 'bar', data: bm.map(x => x.n), itemStyle: { color: T.petrol, borderRadius: [4, 4, 0, 0] }, barGap: '12%' },
        { name: String(computed.p.py), type: 'bar', data: bm.map(x => x.pn), itemStyle: { color: T.mist, borderRadius: [4, 4, 0, 0] } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const paOption = useMemo((): ChartOption => {
    const { T, pareto, n80Count } = computed
    return {
      ...{ animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid },
      tooltip: { ...tip(T), trigger: 'axis', formatter: (qs: { name: string; value: number }[]) => `${esc(qs[0]?.name ?? '')}<br><b>${usd(qs[0]?.value ?? 0)}</b> · acumulado ${pct(qs[1]?.value ?? 0)}` },
      xAxis: xc(T, pareto.map(c => c.name), { axisLabel: { show: false } }),
      yAxis: [
        yv(T),
        yv(T, axp, { max: 1, splitLine: { show: false } }),
      ],
      series: [
        { type: 'bar', data: pareto.map((c, i) => ({ value: c.v, itemStyle: { color: i < n80Count ? T.petrol : T.mist } })), barWidth: '70%' },
        { type: 'line', yAxisIndex: 1, data: pareto.map(c => c.cum), symbol: 'none', smooth: true, lineStyle: { color: T.terra, width: 2 }, markLine: { silent: true, symbol: 'none', data: [{ yAxis: 0.8 }], lineStyle: { color: T.mut, type: 'dashed' as const }, label: { show: false } } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, n80, cls, kpis, chRows, topC, topP, find } = computed

  const setVm = (v: string) => filters.set('vm', v)

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} sparkHtml={k.sparkHtml} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <div className="row">
            <div>
              <h3>Evolución contra presupuesto y año anterior</h3>
              <p className="sub">{vm === 'mes' ? 'Ventas netas por mes' : 'Ventas netas acumuladas en el año'}</p>
            </div>
            <div className="tabs">
              <button type="button" className={vm === 'mes' ? 'on' : ''} onClick={() => setVm('mes')}>Mensual</button>
              <button type="button" className={vm === 'acum' ? 'on' : ''} onClick={() => setVm('acum')}>Acumulado</button>
            </div>
          </div>
          <div className="fig t"><div><Chart option={evOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Real</span>
            <span><i className="ln" style={{ background: T.terra }}></i>Presupuesto</span>
            <span><i className="ln" style={{ background: T.graph }}></i>{p.py}</span>
          </div>
        </section>
        <section className="card">
          <h3>Ventas por canal</h3>
          <p className="sub">Participación y variación contra {p.py}</p>
          <div className="rows">
            {chRows.map((c, i) => (
              <div key={i} className="br-row">
                <span className="nm">{c.name}<small>{c.pct} del total</small></span>
                <span className="track"><span className="fill" style={{ width: `${Math.min(100, c.barW)}%`, '--c': 'var(--sage)' } as React.CSSProperties}></span></span>
                <span className="num">{c.value}</span>
                <span className="num hide-s" dangerouslySetInnerHTML={{ __html: c.chipHtml }} />
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid g2e" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Ventas por centro de distribución</h3>
          <p className="sub">{p.py + 1} contra {p.py}</p>
          <div className="fig s"><div><Chart option={brcOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>{p.py + 1}</span>
            <span><i style={{ background: T.mist }}></i>{p.py}</span>
          </div>
        </section>
        <section className="card">
          <h3>Concentración de clientes</h3>
          <p className="sub">{n80} clientes ({pct(n80 / cls.length, 0)}) explican el 80% de las ventas</p>
          <div className="fig s"><div><Chart option={paOption} /></div></div>
        </section>
      </div>

      <div className="grid g2e" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Top 15 clientes</h3>
          <p className="sub">Tocá un cliente para ver su historia clínica</p>
          <div className="tw" style={{ maxHeight: 560 }}>
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Ventas</th>
                  <th className="n">vs {p.py}</th>
                  <th className="n">Participación</th>
                  <th className="n">Margen</th>
                </tr>
              </thead>
              <tbody>
                {topC.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <span className="nm">{esc(c.cl.n)}</span>
                      <span className="mt">{CH[c.cl.ch]} · {computed.T && ''}</span>
                    </td>
                    <td className="n">{c.n}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: c.vr }} />
                    <td className="n">{c.shr}<span className="mini"><b style={{ width: `${c.barW}%` }}></b></span></td>
                    <td className="n">{c.mg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card">
          <h3>Top 15 productos</h3>
          <p className="sub">SKUs ordenados por ventas netas</p>
          <div className="tw" style={{ maxHeight: 560 }}>
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th className="n">Ventas</th>
                  <th className="n">vs {p.py}</th>
                  <th className="n">Unidades</th>
                  <th className="n">Margen</th>
                </tr>
              </thead>
              <tbody>
                {topP.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <span className="nm">{esc(c.pr.n)}</span>
                      <span className="mt">{c.fam} · {c.pr.code}</span>
                    </td>
                    <td className="n">{c.n}</td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: c.vr }} />
                    <td className="n">{c.q}</td>
                    <td className="n">{c.mg}</td>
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
