'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { usd, sg, chip, axp, tc } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, LN } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'ventas')!
const SHEET = MOD.sheets.find(s => s.id === 'variacion')!

interface DecompResult {
  py: number; cy: number; price: number; vol: number; mix: number; newC: number; lost: number
}

function decomp(
  ds: ReturnType<typeof import('@/lib/data/singleton').getDataset>,
  idx: number[],
  p: ReturnType<typeof getPeriod>,
  RL: Uint8Array,
  filt?: (i: number) => boolean
): DecompResult {
  const { facts: F } = ds
  const cg = new Map<number, [number, number]>()
  for (const i of idx) {
    if (filt && !filt(i)) continue
    const m = F.M[i]
    const cur = m >= p.a && m <= p.b, prv = m >= p.pa && m <= p.pb
    if (!cur && !prv) continue
    const c = F.C[i]
    if (!cg.has(c)) cg.set(c, [0, 0])
    cg.get(c)![cur ? 0 : 1] += F.N[i]
  }
  let newC = 0, lost = 0
  const cont = new Set<number>()
  cg.forEach((v, c) => {
    if (v[1] === 0) newC += v[0]
    else if (v[0] === 0) lost += v[1]
    else cont.add(c)
  })
  const sk = new Map<number, [number, number, number, number]>()
  for (const i of idx) {
    if (filt && !filt(i)) continue
    const c = F.C[i]
    if (!cont.has(c)) continue
    const m = F.M[i]
    const cur = m >= p.a && m <= p.b, prv = m >= p.pa && m <= p.pb
    if (!cur && !prv) continue
    const k = F.P[i]
    if (!sk.has(k)) sk.set(k, [0, 0, 0, 0])
    const o = sk.get(k)!
    if (cur) { o[0] += F.Q[i]; o[1] += F.N[i] }
    else { o[2] += F.Q[i]; o[3] += F.N[i] }
  }
  let q1 = 0, n1 = 0, q0 = 0, n0 = 0, price = 0
  sk.forEach(o => {
    q1 += o[0]; n1 += o[1]; q0 += o[2]; n0 += o[3]
    if (o[0] && o[2]) price += o[0] * (o[1] / o[0] - o[3] / o[2])
  })
  const vol = (q1 - q0) * (n0 / (q0 || 1))
  const mix = (n1 - n0) - price - vol
  const py = [...cg.values()].reduce((s, v) => s + v[1], 0)
  const cy = [...cg.values()].reduce((s, v) => s + v[0], 0)
  return { py, cy, price, vol, mix, newC, lost }
}

export default function VariacionSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RL } = rowIdx

    const d = decomp(ds, idx, p, RL)
    const ld = LN.map((l, li) => ({ l, ...decomp(ds, idx, p, RL, i => RL[i] === li) }))

    const find = `Las ventas pasan de ${usd(d.py)} a <em>${usd(d.cy)}</em>. El precio aporta ${usd(d.price)}, el volumen ${usd(d.vol)} y el mix ${usd(d.mix)}; los clientes nuevos suman ${usd(d.newC)} y los perdidos restan ${usd(d.lost)}.`

    const kpis = [
      { label: String(p.py), value: usd(d.py), delta: '<span>mismo período</span>' },
      { label: 'Efecto precio', value: usd(d.price), delta: `<span>${sg(d.price / d.py)}</span>` },
      { label: 'Efecto volumen', value: usd(d.vol), delta: `<span>${sg(d.vol / d.py)}</span>` },
      { label: 'Efecto mix', value: usd(d.mix), delta: `<span>${sg(d.mix / d.py)}</span>` },
      { label: 'Clientes nuevos y perdidos', value: usd(d.newC - d.lost), delta: `<span>+${Math.round(d.newC / 1000)}k / −${Math.round(d.lost / 1000)}k</span>` },
      { label: String(y), value: usd(d.cy), delta: chip(d.cy / d.py - 1) },
    ]

    // Waterfall
    const st: [string, number, string?][] = [
      [String(p.py), d.py, 't'],
      ['Precio', d.price],
      ['Volumen', d.vol],
      ['Mix', d.mix],
      ['Clientes nuevos', d.newC],
      ['Clientes perdidos', -d.lost],
      [String(y), d.cy, 't'],
    ]
    let rr = 0
    const wfBase: (number | null)[] = []
    const wfVal: { value: number; real?: number; itemStyle: { color: string; borderRadius: number | number[] } }[] = []
    st.forEach(([, v, t], i) => {
      if (t) {
        wfBase.push(0)
        wfVal.push({ value: v, itemStyle: { color: i ? T.ink : T.graph, borderRadius: [6, 6, 0, 0] } })
        rr = v
      } else {
        const lo = v >= 0 ? rr : rr + v
        wfBase.push(lo)
        wfVal.push({ value: Math.abs(v), real: v, itemStyle: { color: v >= 0 ? T.petrol : T.wine, borderRadius: 4 } })
        rr += v
      }
    })
    const mn = Math.min(d.py, d.cy) * 0.8

    return { p, T, find, kpis, d, ld, st, wfBase, wfVal, mn, LC: LC(T) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const brOption = useMemo((): ChartOption => {
    const { T, st, wfBase, wfVal, mn } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'item', formatter: (q: { name: string; data: { real?: number; value: number } }) => `${q.name}<br><b>${usd(q.data.real != null ? q.data.real : q.data.value)}</b>` },
      xAxis: xc(T, st.map(x => x[0]), { axisLabel: { color: T.mut, interval: 0 } }),
      yAxis: yv(T, undefined, { min: Math.floor(mn / 1e6) * 1e6 }),
      series: [
        { type: 'bar', stack: 'w', data: wfBase, itemStyle: { color: 'transparent' }, tooltip: { show: false } },
        {
          type: 'bar', stack: 'w', barWidth: '52%', data: wfVal,
          label: { show: true, position: 'top', formatter: (q: { data: { real?: number; value: number } }) => (q.data.real != null ? (q.data.real >= 0 ? '+' : '−') : '') + (Math.abs(q.data.real ?? q.data.value) >= 1e3 ? Math.round(Math.abs(q.data.real ?? q.data.value) / 1e3) + 'k' : String(Math.abs(q.data.real ?? q.data.value))), color: T.ink, fontWeight: 600 },
        },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const pvOption = useMemo((): ChartOption => {
    const { T, ld } = computed
    const lr = [...ld].reverse()
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      grid: { left: 6, right: 14, top: 10, bottom: 6, containLabel: true },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? sg(v) : String(v) },
      xAxis: yv(T, axp),
      yAxis: ycat(T, lr.map(x => x.l)),
      series: [
        { name: 'Precio', type: 'bar', stack: 'e', data: lr.map(x => x.price / x.py), itemStyle: { color: T.petrol }, barWidth: '55%' },
        { name: 'Volumen', type: 'bar', stack: 'e', data: lr.map(x => x.vol / x.py), itemStyle: { color: T.sage } },
        { name: 'Mix', type: 'bar', stack: 'e', data: lr.map(x => x.mix / x.py), itemStyle: { color: T.sand } },
        { name: 'Clientes nuevos − perdidos', type: 'bar', stack: 'e', data: lr.map(x => (x.newC - x.lost) / x.py), itemStyle: { color: T.terra } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, d, ld } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Puente de ventas</h3>
          <p className="sub">De {p.py} a {y}: cuánto explica cada efecto</p>
          <div className="fig t"><div><Chart option={brOption} /></div></div>
        </section>
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Precio contra volumen por línea</h3>
          <p className="sub">Variación explicada por cada efecto, en % de las ventas del año anterior</p>
          <div className="fig t"><div><Chart option={pvOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.petrol }}></i>Precio</span>
            <span><i style={{ background: T.sage }}></i>Volumen</span>
            <span><i style={{ background: T.sand }}></i>Mix</span>
            <span><i style={{ background: T.terra }}></i>Clientes nuevos − perdidos</span>
          </div>
        </section>
        <section className="card">
          <h3>Cómo leer este análisis</h3>
          <div className="explain">
            <p><b>Precio:</b> lo que cambió el precio neto de cada producto, en los clientes que compraron los dos años.</p>
            <p><b>Volumen:</b> más o menos unidades, valuadas al precio promedio del año anterior.</p>
            <p><b>Mix:</b> el cambio por vender una canasta más cara o más barata.</p>
            <p><b>Nuevos y perdidos:</b> lo que compraron los clientes que no estaban el año pasado, y lo que dejaron de comprar los que se fueron.</p>
          </div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Descomposición por línea</h3>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Línea</th>
                  <th className="n">{p.py}</th>
                  <th className="n">Precio</th>
                  <th className="n">Volumen</th>
                  <th className="n">Mix</th>
                  <th className="n">Nuevos</th>
                  <th className="n">Perdidos</th>
                  <th className="n">{y}</th>
                  <th className="n">Var.</th>
                </tr>
              </thead>
              <tbody>
                {ld.map((x, i) => (
                  <tr key={i}>
                    <td><b>{x.l}</b></td>
                    <td className="n">{usd(x.py)}</td>
                    <td className={`n ${tc(x.price)}`}>{usd(x.price)}</td>
                    <td className={`n ${tc(x.vol)}`}>{usd(x.vol)}</td>
                    <td className={`n ${tc(x.mix)}`}>{usd(x.mix)}</td>
                    <td className="n t-up">{usd(x.newC)}</td>
                    <td className="n t-dn">{usd(-x.lost)}</td>
                    <td className="n"><b>{usd(x.cy)}</b></td>
                    <td className="n" dangerouslySetInnerHTML={{ __html: chip(x.cy / x.py - 1) }} />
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
