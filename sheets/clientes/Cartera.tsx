'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { buildRowIndexes, getFilteredIndex } from '@/lib/models/aggregations'
import { computeCliModel } from '@/lib/models/clients'
import { getT, LC } from '@/lib/palette'
import { usd, pct, num, chip, esc } from '@/lib/format'
import { tip, xc, yv, ycat, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'clientes')!
const SHEET = MOD.sheets.find(s => s.id === 'cartera')!

const ESTADOS = ['Activo', 'Nuevo', 'En riesgo', 'Perdido']
const ESTC: Record<string, string> = { Activo: 'petrol', Nuevo: 'sage', 'En riesgo': 'sand', Perdido: 'wine' }
const SEGC: Record<string, string> = { A: 'petrol', B: 'sage', C: 'sand', D: 'mist' }

export default function CarteraSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const T = getT()
    const p = getPeriod(filters)
    const model = computeCliModel(ds, filters)

    // Count by estado and segmento
    const byEst: Record<string, number> = { Activo: 0, Nuevo: 0, 'En riesgo': 0, Perdido: 0 }
    const bySeg: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 }
    const byEstN: Record<string, number> = { Activo: 0, Nuevo: 0, 'En riesgo': 0, Perdido: 0 }
    const bySegN: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 }

    for (const o of model) {
      byEst[o.est] = (byEst[o.est] || 0) + 1
      bySeg[o.seg] = (bySeg[o.seg] || 0) + 1
      byEstN[o.est] = (byEstN[o.est] || 0) + o.m12
      bySegN[o.seg] = (bySegN[o.seg] || 0) + o.m12
    }

    const totN = model.reduce((s, o) => s + o.m12, 0)
    const activos = byEst['Activo'] + byEst['Nuevo']
    const enRiesgo = byEst['En riesgo']
    const perdidos = byEst['Perdido']
    const conAlerta = model.filter(o => o.alerts.length > 0).length

    const find = `Cartera de ${model.length} clientes: ${activos} activos, ${enRiesgo} en riesgo, ${perdidos} perdidos. ${conAlerta} tienen alguna alerta activa.`

    const kpis = [
      { label: 'Clientes activos', value: String(activos), delta: `${pct(activos / model.length, 0)} de la cartera` },
      { label: 'En riesgo', value: String(enRiesgo), delta: `${pct(enRiesgo / model.length, 0)} de la cartera` },
      { label: 'Perdidos', value: String(perdidos), delta: `${pct(perdidos / model.length, 0)} de la cartera` },
      { label: 'Con alertas', value: String(conAlerta), delta: `${pct(conAlerta / model.length, 0)} de la cartera` },
      { label: 'Segmento A (top 50%)', value: String(bySeg['A']), delta: `${pct(bySegN['A'] / (totN || 1), 0)} de ventas` },
      { label: 'Ticket promedio anual', value: usd(totN / (model.length || 1)), delta: '' },
    ]

    // Top clients table
    const topCli = model.filter(o => o.seg === 'A' || o.seg === 'B').sort((a, b) => b.m12 - a.m12).slice(0, 20)

    return { p, T, find, kpis, model, byEst, bySeg, byEstN, bySegN, topCli, LC: LC(T) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo])

  const estOption = useMemo((): ChartOption => {
    const { T, byEst } = computed
    const colors: Record<string, string> = { Activo: T.petrol, Nuevo: T.sage, 'En riesgo': T.sand, Perdido: T.wine }
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      tooltip: { ...tip(T), trigger: 'item' },
      series: [{
        type: 'pie', radius: ['40%', '70%'],
        data: ESTADOS.map(e => ({ name: e, value: byEst[e] || 0, itemStyle: { color: colors[e] } })),
        itemStyle: { borderRadius: 4, borderWidth: 2, borderColor: T.panel },
        label: { formatter: (q: { name: string; value: number; percent: number }) => `${q.name}\n${q.value}`, fontSize: 11, color: T.ink },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const segOption = useMemo((): ChartOption => {
    const { T, bySeg, bySegN } = computed
    const segs = ['A', 'B', 'C', 'D']
    const segColors: Record<string, string> = { A: T.petrol, B: T.sage, C: T.sand, D: T.mist }
    return {
      animationDuration: 700, textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut }, grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis' },
      xAxis: xc(T, segs.map(s => `Seg. ${s}`)),
      yAxis: [
        { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => String(v) }, splitLine: { lineStyle: { color: T.grid } }, name: 'Clientes' },
        yv(T, (v) => usd(v), { splitLine: { show: false } }),
      ],
      series: [
        { name: 'Clientes', type: 'bar', data: segs.map(s => ({ value: bySeg[s] || 0, itemStyle: { color: segColors[s], borderRadius: [4, 4, 0, 0] } })), barWidth: '45%' },
        { name: 'Ventas', type: 'line', yAxisIndex: 1, data: segs.map(s => bySegN[s] || 0), symbol: 'circle', symbolSize: 7, lineStyle: { color: T.terra, width: 2 }, itemStyle: { color: T.terra } },
      ],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { p, T, find, kpis, topCli } = computed

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />
      <div className="kpis">
        {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
      </div>

      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Estado de la cartera</h3>
          <p className="sub">Distribución por estado</p>
          <div className="fig t"><div><Chart option={estOption} /></div></div>
        </section>
        <section className="card">
          <h3>Segmentación ABC</h3>
          <p className="sub">Clientes y ventas por segmento</p>
          <div className="fig t"><div><Chart option={segOption} /></div></div>
        </section>
      </div>

      <div className="grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Segmentos A y B</h3>
          <p className="sub">Clientes de mayor valor ordenados por ventas</p>
          <div className="tw" style={{ maxHeight: 480 }}>
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="n">Seg.</th>
                  <th className="n">Estado</th>
                  <th className="n">Ventas 12m</th>
                  <th className="n">Frecuencia</th>
                  <th className="n">Días sin comprar</th>
                </tr>
              </thead>
              <tbody>
                {topCli.map((o, i) => (
                  <tr key={i}>
                    <td>{esc(o.c.n)}</td>
                    <td className="n"><span className="sgt" style={{ color: `var(--${SEGC[o.seg]})`, fontWeight: 700 }}>{o.seg}</span></td>
                    <td className="n"><span className="tag" style={{ color: `var(--${ESTC[o.est]})` }}>{o.est}</span></td>
                    <td className="n">{usd(o.m12)}</td>
                    <td className="n">{o.freq ? `${num(Math.round(o.freq))} días` : '–'}</td>
                    <td className={`n ${o.freq && o.days > o.freq * 1.6 ? 't-dn' : ''}`}>{num(o.days)}</td>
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
