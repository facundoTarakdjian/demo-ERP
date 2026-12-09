'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, group, byMonth } from '@/lib/models/aggregations'
import { getT, LC } from '@/lib/palette'
import { usd, pct, sg, chip, axp, mlab } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, ZONES, CH, BR } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'ventas')!
const SHEET = MOD.sheets.find(s => s.id === 'zonas')!

export default function ZonasSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const rowIdx = buildRowIndexes(ds)
    const idx = getFilteredIndex(ds, filters, rowIdx.RZ, rowIdx.RC, rowIdx.RV, rowIdx.RL)
    const T = getT()
    const p = getPeriod(filters)
    const { RZ, RC, RB } = rowIdx
    const { months, NM } = ds

    const zs = group(ds, idx, RZ, i => RZ[i], false, filters).sort((a, b) => b.at - a.at)
    const chs = group(ds, idx, RZ, i => RC[i], false, filters).sort((a, b) => b.vr - a.vr)
    const brs = group(ds, idx, RZ, i => RB[i], false, filters).sort((a, b) => a.k - b.k)
    const AS = 1.5

    const best = zs[0], worst = zs[zs.length - 1]
    const find = `${zs.length > 1 ? `<em>${ZONES[best.k]}</em> lidera el cumplimiento con ${pct(best.at, 0)} y <em>${ZONES[worst.k]}</em> queda en ${pct(worst.at, 0)}. ` : ''}El canal que más crece es ${CH[chs[0]?.k ?? 0]} (${sg(chs[0]?.vr ?? 0)}).`

    const kpis = zs.slice(0, 6).map(z => ({
      label: ZONES[z.k],
      value: usd(z.n),
      delta: chip(z.vr) + ` <span>${pct(z.at, 0)} del ppto</span>`,
    }))

    // Heatmap data: zone × channel variation
    const d: [number, number, number | string][] = []
    ZONES.forEach((_, zi) => {
      CH.forEach((_, ci) => {
        const o = group(ds, idx, RZ, i => RZ[i] === zi && RC[i] === ci ? 1 : null, false, filters)[0]
        d.push([ci, zi, o && o.pn ? +o.vr.toFixed(4) : '-'])
      })
    })

    // Channel mix by month
    const CM = byMonth(ds, idx, i => RC[i], CH.length)
    const mixMs: number[] = []
    for (let m = p.pa; m <= p.b; m++) mixMs.push(m)

    return {
      p, T, find, kpis, zs, chs, brs, d, CM, mixMs, AS,
      ZONES, CH, BR,
      LC: LC(T),
      months, NM,
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const zcOption = useMemo((): ChartOption => {
    const { T, d } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      grid: { left: 6, right: 6, top: 6, bottom: 40, containLabel: true },
      tooltip: { ...tip(T), trigger: 'item', formatter: (q: { value: [number, number, number] }) => `${ZONES[q.value[1]]} · ${CH[q.value[0]]}<br><b>${sg(q.value[2])}</b>` },
      xAxis: xc(T, CH, { axisLabel: { color: T.ink, interval: 0, fontSize: 11 } }),
      yAxis: ycat(T, ZONES),
      visualMap: {
        min: -0.25, max: 0.25, orient: 'horizontal', left: 'center', bottom: 0,
        itemHeight: 200, itemWidth: 10, text: ['+25%', '−25%'],
        textStyle: { color: T.mut, fontSize: 11 },
        inRange: { color: [T.wine, T.soft, T.petrol] },
      },
      series: [{
        type: 'heatmap', data: d,
        label: { show: true, formatter: (q: { value: [number, number, number | string] }) => typeof q.value[2] === 'number' ? sg(q.value[2], 0) : '', fontSize: 11, color: T.ink },
        itemStyle: { borderColor: T.panel, borderWidth: 3, borderRadius: 6 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const mxOption = useMemo((): ChartOption => {
    const { T, CM, mixMs, months, NM, LC } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? pct(v) : String(v) },
      xAxis: xc(T, mixMs.map(m => mlab(months, NM, m))),
      yAxis: yv(T, axp, { max: 1 }),
      series: CH.map((c, ci) => ({
        name: c, type: 'bar', stack: 'm', barWidth: '70%',
        data: mixMs.map(m => CM[ci][m] / CH.reduce((s, _, k) => s + CM[k][m], 0)),
        itemStyle: { color: LC[ci] },
      })),
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const cdOption = useMemo((): ChartOption => {
    const { T, brs, LC } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      grid: { left: 6, right: 60, top: 10, bottom: 6, containLabel: true },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: yv(T),
      yAxis: ycat(T, brs.map(x => BR[x.k])),
      series: [{
        type: 'bar', data: brs.map((x, i) => ({ value: x.n, itemStyle: { color: LC[i], borderRadius: 5 } })),
        barWidth: '50%',
        label: { show: true, position: 'right', formatter: (q: { value: number; dataIndex: number }) => `${usd(q.value)}  ${sg(brs[q.dataIndex].vr, 0)}`, color: T.ink, fontWeight: 600 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, zs, LC: lc } = computed

  const { setZ } = useFilters()

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Cumplimiento por zona</h3>
          <p className="sub">Real sobre presupuesto; la marca es el 100%. Tocá una zona para filtrar.</p>
          <div className="rows">
            {zs.map((zone, i) => (
              <button key={i} type="button" className="br-row" onClick={() => setZ(zone.k)} title={`Filtrar por ${ZONES[zone.k]}`}>
                <span className="nm">{ZONES[zone.k]}<small>{usd(zone.n)}</small></span>
                <span className="track">
                  <span className="fill" style={{ width: `${Math.min(zone.at, 1.5) / 1.5 * 100}%`, '--c': zone.at >= 1 ? 'var(--petrol)' : 'var(--terra)' } as React.CSSProperties}></span>
                  <span className="tick" style={{ left: `${100 / 1.5}%` }}></span>
                </span>
                <span className="num"><b className={zone.at >= 1 ? 't-up' : 't-dn'}>{pct(zone.at, 0)}</b></span>
                <span className="num hide-s" dangerouslySetInnerHTML={{ __html: chip(zone.vr) }} />
              </button>
            ))}
          </div>
        </section>
        <section className="card">
          <h3>Crecimiento por zona y canal</h3>
          <p className="sub">Variación contra {p.py}</p>
          <div className="fig t"><div><Chart option={zcOption} /></div></div>
        </section>
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Mezcla de canales mes a mes</h3>
          <p className="sub">Participación de cada canal en la venta</p>
          <div className="fig t"><div><Chart option={mxOption} /></div></div>
          <div className="legend">
            {CH.map((c, i) => <span key={i}><i style={{ background: lc[i] }}></i>{c}</span>)}
          </div>
        </section>
        <section className="card">
          <h3>Centros de distribución</h3>
          <p className="sub">Ventas y crecimiento de cada CD</p>
          <div className="fig t"><div><Chart option={cdOption} /></div></div>
        </section>
      </div>
    </>
  )
}
