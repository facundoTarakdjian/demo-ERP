'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex, sum } from '@/lib/models/aggregations'
import { computeFinancials, computePURF, computeScopedFIN } from '@/lib/models/finance'
import { getT, LC } from '@/lib/palette'
import { usd, pct, chip, spp, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'compras')!
const SHEET = MOD.sheets.find(s => s.id === 'gastos')!

export default function GastosSheet() {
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
    const scopeNote = hasScope ? 'Gastos asignados por participación en ventas' : ''
    const T = getT()
    const p = getPeriod(filters)
    const { months, NM } = ds

    const s = (a: ArrayLike<number>) => sum(a, p.a, p.b)
    const sp = (a: ArrayLike<number>) => sum(a, p.pa, p.pb)

    const com = s(FIN.com), log2 = s(FIN.log), sue = s(FIN.sue), otr = s(FIN.otr), dep = s(FIN.dep), int = s(FIN.int)
    const pcom = sp(FIN.com), plog = sp(FIN.log), psue = sp(FIN.sue), potr = sp(FIN.otr)
    const totOpx = com + log2 + sue + otr
    const totN = s(FIN.N)

    const find = `Gastos operativos totales: ${usd(totOpx)} (${pct(totOpx / (totN || 1))} de ventas). Período ${p.lab}.`

    const kpis = [
      { label: 'Gastos operativos', value: usd(totOpx), delta: pct(totOpx / (totN || 1)) + ' de ventas' },
      { label: 'Comisiones', value: usd(com), delta: chip(com / pcom - 1) + ' vs ' + p.py },
      { label: 'Logística', value: usd(log2), delta: chip(log2 / plog - 1) + ' vs ' + p.py },
      { label: 'Sueldos y cargas', value: usd(sue), delta: chip(sue / psue - 1) + ' vs ' + p.py },
      { label: 'Otros gastos', value: usd(otr), delta: chip(otr / potr - 1) + ' vs ' + p.py },
      { label: 'Depreciaciones e intereses', value: usd(dep + int), delta: '' },
    ]

    const ms = Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i)

    return { p, T, find, kpis, ms, FIN, months, NM, com, log2, sue, otr, dep, int, pcom, plog, psue, potr, LC: LC(T), scopeNote }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const opxOption = useMemo((): ChartOption => {
    const { T, ms, FIN, months, NM } = computed
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, ms.map(m => mlab(months, NM, m))),
      yAxis: yv(T),
      series: [
        { name: 'Comisiones', type: 'bar', stack: 'opx', data: ms.map(m => FIN.com[m]), itemStyle: { color: T.mist } },
        { name: 'Logística', type: 'bar', stack: 'opx', data: ms.map(m => FIN.log[m]), itemStyle: { color: T.petrol } },
        { name: 'Sueldos', type: 'bar', stack: 'opx', data: ms.map(m => FIN.sue[m]), itemStyle: { color: T.sage } },
        { name: 'Otros', type: 'bar', stack: 'opx', data: ms.map(m => FIN.otr[m]), itemStyle: { color: T.sand } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const yoyOption = useMemo((): ChartOption => {
    const { T, com, log2, sue, otr, pcom, plog, psue, potr } = computed
    const cats = ['Comisiones', 'Logística', 'Sueldos', 'Otros']
    const vals = [
      pcom > 0 ? com / pcom - 1 : 0,
      plog > 0 ? log2 / plog - 1 : 0,
      psue > 0 ? sue / psue - 1 : 0,
      potr > 0 ? otr / potr - 1 : 0,
    ]
    const mx = Math.max(...vals.map(Math.abs), 0.05) * 1.4
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: { ...baseGrid, left: 100 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? spp(v) : String(v) },
      xAxis: { type: 'value', min: -mx, max: mx, axisLabel: { color: T.mut, formatter: (v: number) => spp(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: cats, axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [{
        type: 'bar', barWidth: '55%',
        data: vals.map(v => ({
          value: v,
          itemStyle: { color: v >= 0 ? T.wine : T.petrol, borderRadius: v >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] },
        })),
        label: {
          show: true,
          position: (q: { dataIndex: number }) => (vals[q.dataIndex] ?? 0) >= 0 ? 'right' : 'left',
          formatter: (q: { value: number }) => spp(q.value),
          color: T.ink, fontSize: 11,
        },
        markLine: { silent: true, symbol: 'none', data: [{ xAxis: 0 }], lineStyle: { color: T.line, width: 1 } },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, scopeNote } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} note={scopeNote} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Gastos operativos por mes</h3>
          <p className="sub">Apilados por categoría</p>
          <div className="fig t"><div><Chart option={opxOption} /></div></div>
          <div className="legend">
            <span><i style={{ background: T.mist }}></i>Comisiones</span>
            <span><i style={{ background: T.petrol }}></i>Logística</span>
            <span><i style={{ background: T.sage }}></i>Sueldos</span>
            <span><i style={{ background: T.sand }}></i>Otros</span>
          </div>
        </section>
        <section className="card">
          <h3>Variación año sobre año</h3>
          <p className="sub">{p.lab} vs {p.py} — qué categoría subió más</p>
          <div className="fig t"><div><Chart option={yoyOption} /></div></div>
        </section>
      </div>
    </>
  )
}
