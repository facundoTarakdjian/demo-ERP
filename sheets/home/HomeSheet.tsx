'use client'
import { useMemo } from 'react'
import Link from 'next/link'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, computeMonthly, group, sum } from '@/lib/models/aggregations'
import { computeFinancials, computePURF } from '@/lib/models/finance'
import { computeCliModel, computeFamSpend, computeCross } from '@/lib/models/clients'
import { getT, LC } from '@/lib/palette'
import { usd, pct, sg, spp, chip, num, spark, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import Kpi from '@/components/ui/Kpi'
import { MODS, TOURS, SVG_ICONS, LN } from '@/lib/nav/modules'
import type { Tour } from '@/lib/store/filters'
import { type ChartOption } from '@/lib/chartDefaults'

export default function HomeSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, tour, setTour } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const MT = computeMonthly(ds, idx, rowIdx.RZ)
    const PURF = computePURF(ds, rowIdx.RF)
    const FIN = computeFinancials(ds, rowIdx.RF, PURF)
    const T = getT()
    const p = getPeriod(filters)
    const { RL } = rowIdx
    const { months, NM } = ds

    const s = (a: ArrayLike<number>) => sum(a, p.a, p.b)
    const sp = (a: ArrayLike<number>) => sum(a, p.pa, p.pb)

    const n = s(MT.N), pn = sp(MT.N), b = s(MT.B)
    const k = s(MT.K), pk = sp(MT.K)
    const mg = (n - k) / n, pmg = (pn - pk) / pn
    const cm = s(MT.A), pcm = sp(MT.A)
    const eb = s(FIN.ebitda), peb = sp(FIN.ebitda)

    const rng = (a: ArrayLike<number>) => Array.from(a).slice(p.a, p.b + 1)
    const mgS = rng(MT.N).map((v, i) => (v - MT.K[p.a + i]) / v)

    const ln = group(ds, idx, rowIdx.RZ, i => RL[i], false, filters).sort((a, c) => (a.mg - a.pmg) - (c.mg - c.pmg))
    const w = ln[0]

    const find = `Las ventas ${n >= pn ? 'crecen' : 'caen'} <em>${sg(n / pn - 1)}</em> contra ${p.py} y ${n >= b ? `superan el presupuesto en <em>${sg(n / b - 1)}</em>` : `quedan <em>${pct(1 - n / b)}</em> debajo del presupuesto`}. El margen bruto ${mg >= pmg ? 'mejora' : 'cede'} ${spp(mg - pmg).replace('−', '')}${w && w.mg - w.pmg < -0.01 ? `, con ${LN[w.k]} como foco: sus costos suben más rápido que sus precios` : ''}.`

    const kpis = [
      { label: 'Ventas netas', value: usd(n), delta: chip(n / pn - 1) + ' vs ' + p.py + ' ' + chip(n / b - 1) + ' vs ppto', sparkHtml: spark(rng(MT.N), T.petrol) },
      { label: 'Margen bruto', value: pct(mg), delta: chip(mg - pmg, false, true) + ' vs ' + p.py, sparkHtml: spark(mgS, T.terra) },
      { label: 'EBITDA consolidado', value: usd(eb), delta: chip(eb / peb - 1) + ` <span>${pct(eb / s(FIN.N))} de ventas</span>`, sparkHtml: spark(rng(FIN.ebitda), T.sage) },
      { label: 'Clientes con compra', value: num(MT.A[p.b]) + ' <small>en ' + months[p.b].mes.toLowerCase() + '</small>', delta: chip(MT.A[p.b] / MT.A[p.b - 12] - 1) + ' vs ' + p.py, sparkHtml: spark(rng(MT.A), T.wine) },
      { label: 'Ticket mensual por cliente', value: usd(n / cm), delta: chip((n / cm) / (pn / pcm) - 1) + ' vs ' + p.py, sparkHtml: spark(rng(MT.N).map((v, i) => v / MT.A[p.a + i]), T.sand) },
      { label: 'Caja al cierre', value: usd(FIN.cash[p.b]), delta: chip(FIN.cash[p.b] / FIN.cash[p.b - 12] - 1) + ' interanual', sparkHtml: spark(rng(FIN.cash), T.petrol) },
    ]

    // Insight cards (simplified - use what's computed)
    const R = computeCliModel(ds, filters)
    const lostAB = R.filter(o => o.ciclo === 'Perdido' && o.lostDays !== null && o.lostDays <= 90 && (o.seg === 'A' || o.seg === 'B'))
    const famSpend = computeFamSpend(ds, idx, rowIdx.RF, filters)
    const cx = computeCross(ds, famSpend)
    const neg = R.filter(o => o.m12 > 0).length // placeholder for neg contribution clients

    // "llamar" calls: clients where freq is overdue
    const calls = R.filter(o => o.ciclo !== 'Perdido' && o.freq && o.days > o.freq).slice(0, 40)

    // Vendor at% (placeholder: use group by vendor)
    const vendGs = group(ds, idx, rowIdx.RZ, i => rowIdx.RV[i], false, filters).sort((a, b2) => a.at - b2.at)
    const worstVend = vendGs[0]

    const ins: [string, string, string, string, string][] = [
      ['clientes/llamar', 'sage', 'A quién llamar', usd(calls.reduce((t, x) => t + x.avg, 0)), `de venta esperada en ${calls.length} llamados prioritarios de esta semana`],
      ['clientes/perdidos', 'sage', 'Reactivación', num(lostAB.length) + ' clientes A y B', 'se perdieron en los últimos 90 días y la ventana sigue abierta'],
      ['clientes/cruzada', 'sage', 'Venta cruzada', usd(cx.opps.reduce((t, o) => t + o.pot, 0)), `de potencial anual en ${num(cx.opps.length)} oportunidades detectadas`],
      ['ventas/resumen', 'terra', 'Ventas', usd(n), `${sg(n / pn - 1)} contra ${p.py}`],
      ...(w ? [['compras/costos', 'mist', 'Costos', LN[w.k], `pierde ${spp(Math.abs(w.mg - w.pmg)).slice(1)} de margen: el costo sube más que el precio`] as [string, string, string, string, string]] : []),
      ...(worstVend ? [['vendedores/ranking', 'wine', 'Vendedores', ds.VEND[worstVend.k]?.n ?? '–', `está en ${pct(worstVend.at, 0)} de su cuota, el más lejos del objetivo`] as [string, string, string, string, string]] : []),
    ]

    const tourMods = TOURS[tour]?.[1] ?? TOURS.todo[1]

    return {
      p, T, find, kpis, ins, tourMods,
      MT, FIN, months, NM,
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, tour])

  const heroOption = useMemo((): ChartOption => {
    const { T, MT, FIN, p, months, NM } = computed
    const lab = months.map(m => m.lab)
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      grid: { left: 6, right: 74, top: 30, bottom: 6, containLabel: true },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, lab, { boundaryGap: false }),
      yAxis: yv(T),
      series: [
        {
          name: 'Ventas netas', type: 'line', data: Array.from(MT.N),
          smooth: 0.35, symbol: 'none',
          lineStyle: { width: 2.5, color: T.petrol },
          areaStyle: { color: T.petrol + 'cc' },
          markArea: {
            silent: true,
            itemStyle: { color: T.terra + '12' },
            data: [[{ xAxis: lab[p.a] }, { xAxis: lab[p.b] }]],
          },
          endLabel: {
            show: true,
            formatter: () => usd(MT.N[NM - 1]),
            color: T.ink, fontWeight: 700, fontSize: 13,
          },
        },
        {
          name: 'Presupuesto', type: 'line',
          data: Array.from(MT.B).slice(0, NM).map((v, i) => i >= 12 ? v : null),
          smooth: 0.35, symbol: 'none',
          lineStyle: { width: 2, type: [6, 4], color: T.terra },
        },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, ins, tourMods } = computed

  return (
    <>
      <div className="hd" style={{ '--c': 'var(--ink)' } as React.CSSProperties}>
        <h1>
          <span className="pre">Altamar Distribuciones</span>
          <span className="br">[</span>Inicio<span className="br">]</span>
        </h1>
        <div className="per">
          <b>{p.lab}</b>comparado con {p.py}
        </div>
        {find && <p className="find" dangerouslySetInnerHTML={{ __html: find }} />}
      </div>

      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} sparkHtml={k.sparkHtml} />)}
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <h3>Ventas netas mensuales, enero 2024 a noviembre 2026</h3>
        <p className="sub">Real contra presupuesto. Sombreado: {p.lab}.</p>
        <div className="fig t"><div><Chart option={heroOption} /></div></div>
        <div className="legend">
          <span><i className="ln" style={{ background: T.petrol }}></i>Ventas netas</span>
          <span><i className="ln" style={{ background: T.terra }}></i>Presupuesto</span>
        </div>
      </section>

      <h2 className="sec">Para mirar esta semana</h2>
      <div className="insg">
        {ins
          .filter(([go]) => tourMods.includes(go.split('/')[0]))
          .map(([go, c, t, v, d], i) => {
            const [mod, sheet] = go.split('/')
            return (
              <Link
                key={i}
                href={`/${mod}/${sheet}`}
                className="ins"
                style={{ '--c': `var(--${c})`, textDecoration: 'none' } as React.CSSProperties}
              >
                <span className="ins-t">{t}</span>
                <b dangerouslySetInnerHTML={{ __html: v }} />
                <span>{d}</span>
                <span className="ins-go">Ver hoja →</span>
              </Link>
            )
          })}
      </div>

      <div className="tours">
        <h2 className="sec">Módulos</h2>
        <span>Recorrido para esta reunión:</span>
        <div className="tabs">
          {Object.entries(TOURS).map(([k, v]) => (
            <button key={k} type="button" className={tour === k ? 'on' : ''} onClick={() => setTour(k as Tour)}>
              {v[0]}
            </button>
          ))}
        </div>
      </div>

      <div className="tiles">
        {MODS.slice(1).map(m => {
          const inTour = tourMods.includes(m.id)
          return (
            <Link
              key={m.id}
              href={`/${m.id}/${m.sheets[0]?.id ?? ''}`}
              className={`tile ${inTour ? '' : 'off'}`}
              style={{ '--c': `var(--${m.c})` } as React.CSSProperties}
            >
              <div className="top2">
                <span className="ic">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ width: 20, height: 20 }}
                    dangerouslySetInnerHTML={{ __html: SVG_ICONS[m.ic] }}
                  />
                </span>
                <span className="cnt">{m.sheets.length} hojas</span>
              </div>
              <h4>{m.t}</h4>
              <p>{m.d}</p>
              <div className="shs">
                {m.sheets.map((s, i) => <span key={i}>{s.t}</span>)}
              </div>
            </Link>
          )
        })}
      </div>
    </>
  )
}
