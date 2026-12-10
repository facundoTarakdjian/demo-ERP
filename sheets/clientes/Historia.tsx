'use client'
import { useMemo } from 'react'
import { useFilters } from '@/lib/store/filters'
import { getDataset } from '@/lib/data/singleton'
import { getPeriod } from '@/lib/models/period'
import { computeCliModel } from '@/lib/models/clients'
import { getT } from '@/lib/palette'
import { usd, pct, num, esc, mlab } from '@/lib/format'
import { tip, xc, yv, baseGrid } from '@/lib/chartDefaults'
import Chart from '@/components/Chart'
import SheetHeader from '@/components/layout/SheetHeader'
import Kpi from '@/components/ui/Kpi'
import { MODS, CH, ZONES } from '@/lib/nav/modules'
import { type ChartOption } from '@/lib/chartDefaults'

const MOD = MODS.find(m => m.id === 'clientes')!
const SHEET = MOD.sheets.find(s => s.id === 'historia')!

const ESTC: Record<string, string> = { Activo: 'petrol', Nuevo: 'sage', 'En riesgo': 'sand', Perdido: 'wine' }

export default function HistoriaSheet() {
  const filters = useFilters()
  const { y, z, ch, vend, line, dateTo, hc, hq } = filters
  const ds = getDataset()

  const computed = useMemo(() => {
    const T = getT()
    const p = getPeriod(filters)
    const { CL, months, NM, FAM, LN, VEND, facts: F } = ds
    const model = computeCliModel(ds, filters)

    // Quick selector lists
    const riesgoAB = model
      .filter(o => o.est === 'En riesgo' && (o.seg === 'A' || o.seg === 'B'))
      .sort((a, b) => b.m12 - a.m12).slice(0, 8)
    const perdidosRec = model
      .filter(o => o.est === 'Perdido' && o.lostDays !== null && o.lostDays <= 90)
      .sort((a, b) => b.m12 - a.m12).slice(0, 6)

    // Auto-select: first En riesgo A/B, fallback to first A client
    const defaultClient =
      riesgoAB[0] ??
      model.filter(o => o.seg === 'A').sort((a, b) => b.m12 - a.m12)[0] ??
      null

    // Search
    const q = hq.toLowerCase()
    const searchResults = q.length >= 2
      ? model.filter(o => o.c.n.toLowerCase().includes(q)).slice(0, 20)
      : []

    // Selected client: explicit > auto-default
    const sel = hc >= 0
      ? (model.find(o => o.c.id === hc) ?? null)
      : (hq ? null : defaultClient)

    // Monthly timeline
    let history: { m: number; lab: string; v: number }[] = []
    if (sel) {
      const row = sel.c.id * NM
      history = Array.from({ length: NM }, (_, m) => ({
        m, lab: mlab(months, NM, m), v: ds.cm[row + m] || 0,
      }))
    }

    // Spend by line + family, plus channel family totals — single pass
    const famTot = new Float64Array(FAM.length)
    const lineTot = new Float64Array(LN.length)
    const chanFamTot = new Float64Array(FAM.length)
    const chanClientSet = new Set<number>()
    if (sel) {
      for (let i = 0; i < F.len; i++) {
        if (F.M[i] < p.b - 11 || F.M[i] > p.b) continue
        const prod = ds.P[F.P[i]]
        if (!prod) continue
        const clientId = F.C[i]
        const cl = CL[clientId]
        if (!cl) continue
        if (clientId === sel.c.id) {
          famTot[prod.f] += F.N[i]
          lineTot[prod.l] += F.N[i]
        }
        if (cl.ch === sel.c.ch) {
          chanFamTot[prod.f] += F.N[i]
          chanClientSet.add(clientId)
        }
      }
    }

    const lineSpend = LN
      .map((n, i) => ({ n, v: lineTot[i] }))
      .filter(x => x.v > 0)
      .sort((a, b) => b.v - a.v)

    const nChanClients = Math.max(1, chanClientSet.size)
    const crossOpp = FAM
      .map((fam, fi) => ({
        n: fam.n,
        hasClient: famTot[fi] > 0,
        avgMon: chanFamTot[fi] / 12 / nChanClients,
      }))
      .filter(x => !x.hasClient && x.avgMon > 150)
      .sort((a, b) => b.avgMon - a.avgMon)
      .slice(0, 5)

    // Peer comparison
    const peerModel = sel
      ? model.filter(o => o.c.ch === sel.c.ch && o.seg === sel.seg && o.c.id !== sel.c.id && o.est !== 'Perdido')
      : []
    const peerAvg = (fn: (o: typeof peerModel[0]) => number) =>
      peerModel.length ? peerModel.reduce((s, o) => s + fn(o), 0) / peerModel.length : 0

    const peers = sel && peerModel.length >= 3 ? [
      { label: 'Ventas 12 meses', selVal: sel.m12, peerVal: peerAvg(o => o.m12), isUsd: true, lowerBetter: false },
      { label: 'Ticket promedio', selVal: sel.avg, peerVal: peerAvg(o => o.avg), isUsd: true, lowerBetter: false },
      { label: 'Frecuencia (días)', selVal: sel.freq ?? 0, peerVal: peerAvg(o => o.freq ?? 0), isUsd: false, lowerBetter: true },
      { label: 'Compras en 12m', selVal: sel.f12, peerVal: peerAvg(o => o.f12), isUsd: false, lowerBetter: false },
    ] : []

    const find = sel
      ? `Historia clínica de ${esc(sel.c.n)}. Estado: ${sel.est}. Segmento: ${sel.seg}. Ventas 12m: ${usd(sel.m12)}.`
      : 'Seleccioná un cliente para ver su historia clínica.'

    const kpis = sel ? [
      { label: 'Ventas 12 meses', value: usd(sel.m12), delta: '' },
      { label: 'Ticket promedio', value: usd(sel.avg), delta: '' },
      { label: 'Frecuencia de compra', value: sel.freq ? `${num(Math.round(sel.freq))} días` : '–', delta: '' },
      { label: 'Días sin comprar', value: num(sel.days), delta: sel.freq && sel.days > sel.freq ? 'Demorado' : '' },
      { label: 'Total compras históricas', value: num(sel.compras), delta: `desde ${months[sel.fp]?.mes ?? ''}` },
      { label: 'Saldo cuenta corriente', value: usd(sel.bal), delta: sel.bal > sel.c.limit ? 'Excede límite' : '' },
    ] : []

    return {
      p, T, find, kpis, model, sel, history, searchResults, months, NM,
      riesgoAB, perdidosRec, lineSpend, crossOpp, peers, VEND,
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, hc, hq])

  const histOption = useMemo((): ChartOption => {
    const { T, history, sel } = computed
    if (!history.length) return {}
    // Index of first month on or after expected next order
    let nextIdx = -1
    if (sel?.next) {
      nextIdx = history.findIndex(h => {
        const mo = new Date(ds.months[h.m].y, ds.months[h.m].m, 15)
        return sel.next && mo >= sel.next
      })
    }
    return {
      animationDuration: 700,
      textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      grid: baseGrid,
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: xc(T, history.map(h => h.lab), { axisLabel: { color: T.mut, fontSize: 10, hideOverlap: true } }),
      yAxis: yv(T),
      series: [{
        type: 'bar',
        data: history.map(h => ({
          value: h.v,
          itemStyle: { color: h.v > 0 ? T.petrol : T.line, borderRadius: [4, 4, 0, 0] },
        })),
        barWidth: '65%',
        ...(nextIdx >= 0 ? {
          markLine: {
            silent: true, symbol: 'none',
            data: [{ xAxis: nextIdx }],
            lineStyle: { color: T.sage, type: 'dashed' as const, width: 2 },
            label: { show: true, formatter: 'Próximo pedido', color: T.sage, fontSize: 10, position: 'insideStartTop' },
          },
        } : {}),
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const lineOption = useMemo((): ChartOption => {
    const { T, lineSpend } = computed
    if (!lineSpend.length) return {}
    const rev = [...lineSpend].reverse()
    return {
      animationDuration: 700,
      textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
      grid: { ...baseGrid, left: 120 },
      tooltip: { ...tip(T), trigger: 'axis', valueFormatter: (v: unknown) => typeof v === 'number' ? usd(v) : String(v) },
      xAxis: { type: 'value', axisLabel: { color: T.mut, formatter: (v: number) => usd(v) }, splitLine: { lineStyle: { color: T.grid } } },
      yAxis: { type: 'category', data: rev.map(x => x.n), axisLabel: { color: T.ink, fontSize: 11 }, axisTick: { show: false }, axisLine: { show: false } },
      series: [{
        type: 'bar', barWidth: '55%',
        data: rev.map(x => ({ value: x.v, itemStyle: { color: T.petrol, borderRadius: [0, 4, 4, 0] } })),
        label: { show: true, position: 'right', formatter: (q: { value: number }) => usd(q.value), color: T.ink, fontSize: 11 },
      }],
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computed])

  const { T, find, kpis, sel, searchResults, riesgoAB, perdidosRec, lineSpend, crossOpp, peers, VEND } = computed

  const setHq = (v: string) => filters.set('hq', v)
  const setHc = (id: number) => { filters.set('hc', id); filters.set('hq', '') }

  return (
    <>
      <SheetHeader mod={MOD} sheet={SHEET} find={find} />

      {/* Search + Quick selector */}
      <div className="grid g2" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3>Buscar cliente</h3>
          <input
            type="search"
            placeholder="Nombre del cliente…"
            value={hq}
            onChange={e => setHq(e.target.value)}
            style={{ width: '100%', marginBottom: 8 }}
          />
          {searchResults.length > 0 && (
            <div className="tw" style={{ maxHeight: 200 }}>
              <table>
                <tbody>
                  {searchResults.map((o, i) => (
                    <tr key={i} style={{ cursor: 'pointer' }} onClick={() => setHc(o.c.id)}>
                      <td>{esc(o.c.n)}</td>
                      <td className="n">{o.seg}</td>
                      <td className="n" style={{ color: `var(--${ESTC[o.est]})` }}>{o.est}</td>
                      <td className="n">{usd(o.m12)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <h3>Acceso rápido</h3>
          {riesgoAB.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <p className="sub" style={{ marginBottom: 6 }}>En riesgo — segmento A/B</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {riesgoAB.map((o, i) => (
                  <button
                    key={i}
                    className="tag n"
                    style={{
                      cursor: 'pointer',
                      background: sel?.c.id === o.c.id ? 'var(--sand)' : undefined,
                      color: sel?.c.id === o.c.id ? 'var(--ink)' : undefined,
                      border: 'none',
                    }}
                    onClick={() => setHc(o.c.id)}
                  >
                    {esc(o.c.n)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {perdidosRec.length > 0 && (
            <div>
              <p className="sub" style={{ marginBottom: 6 }}>Perdidos recientes (ventana abierta)</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {perdidosRec.map((o, i) => (
                  <button
                    key={i}
                    className="tag n"
                    style={{
                      cursor: 'pointer',
                      background: sel?.c.id === o.c.id ? 'var(--wine)' : undefined,
                      color: sel?.c.id === o.c.id ? '#fff' : undefined,
                      border: 'none',
                    }}
                    onClick={() => setHc(o.c.id)}
                  >
                    {esc(o.c.n)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {sel && (
        <>
          {/* Identity header */}
          <div className="grid" style={{ marginBottom: 16 }}>
            <section className="card">
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 700 }}>{esc(sel.c.n)}</h2>
                  <p className="sub" style={{ marginTop: 4 }}>
                    {ZONES[sel.c.z]} · {CH[sel.c.ch]} · {VEND[sel.c.v]?.n ?? '–'}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className="tag" style={{ background: `var(--${ESTC[sel.est]})`, color: '#fff', opacity: 0.9 }}>
                    {sel.est}
                  </span>
                  <span className="tag n">Seg. {sel.seg}</span>
                  <span className="tag n">{sel.ciclo}</span>
                  {sel.next && (
                    <span className="tag n" style={{ color: 'var(--sage)' }}>
                      Próximo pedido: {sel.next.getDate()}/{sel.next.getMonth() + 1}/{sel.next.getFullYear()}
                    </span>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* KPIs */}
          <div className="kpis" style={{ marginBottom: 16 }}>
            {kpis.map((k, i) => <Kpi key={i} label={k.label} value={k.value} delta={k.delta} />)}
          </div>

          {/* Timeline + Line mix */}
          <div className="grid g2" style={{ marginBottom: 16 }}>
            <section className="card">
              <h3>Historia de compras</h3>
              <p className="sub">Ventas mensuales — historial completo</p>
              <div className="fig t"><div><Chart option={histOption} style={{ height: '300px' }} /></div></div>
            </section>
            <section className="card">
              <h3>Mix de compra por línea</h3>
              <p className="sub">Últimos 12 meses</p>
              {lineSpend.length > 0
                ? <div className="fig t"><div><Chart option={lineOption} style={{ height: '300px' }} /></div></div>
                : <p className="sub" style={{ padding: '60px 0', textAlign: 'center' }}>Sin compras en los últimos 12 meses</p>
              }
            </section>
          </div>

          {/* Peer comparison */}
          {peers.length > 0 && (
            <div className="grid" style={{ marginBottom: 16 }}>
              <section className="card">
                <h3>Comparación con clientes similares</h3>
                <p className="sub">{CH[sel.c.ch]} · Segmento {sel.seg} — {computed.p.lab}</p>
                <div className="tw">
                  <table>
                    <thead>
                      <tr>
                        <th>Métrica</th>
                        <th className="n">{esc(sel.c.n)}</th>
                        <th className="n">Promedio del segmento</th>
                        <th className="n">vs. promedio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {peers.map((row, i) => {
                        const fmt = (v: number) => row.isUsd ? usd(v) : row.label.includes('Frecuencia') ? `${Math.round(v)} días` : num(v)
                        const diff = row.peerVal > 0 ? row.selVal / row.peerVal - 1 : 0
                        const good = row.lowerBetter ? diff <= 0 : diff >= 0
                        return (
                          <tr key={i}>
                            <td>{row.label}</td>
                            <td className="n"><b>{fmt(row.selVal)}</b></td>
                            <td className="n">{fmt(row.peerVal)}</td>
                            <td className={`n ${good ? 't-up' : 't-dn'}`}>
                              {diff >= 0 ? '+' : ''}{(diff * 100).toFixed(0)}%
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* Cross-sell opportunities */}
          {crossOpp.length > 0 && (
            <div className="grid" style={{ marginBottom: 16 }}>
              <section className="card">
                <h3>Oportunidades de venta cruzada</h3>
                <p className="sub">Familias activas en {CH[sel.c.ch]} que este cliente no compró en los últimos 12 meses</p>
                <div className="tw">
                  <table>
                    <thead>
                      <tr>
                        <th>Familia</th>
                        <th className="n">Venta media del canal (mensual)</th>
                        <th className="n">Potencial estimado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {crossOpp.map((x, i) => (
                        <tr key={i}>
                          <td>{esc(x.n)}</td>
                          <td className="n">{usd(x.avgMon)}</td>
                          <td className="n t-up">{usd(x.avgMon * 0.55)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* Account receivable */}
          {sel.bal > 0 && (
            <div className="grid" style={{ marginBottom: 16 }}>
              <section className="card">
                <h3>Cuenta corriente</h3>
                <div className="tw">
                  <table>
                    <thead>
                      <tr>
                        <th className="n">0-30 días</th>
                        <th className="n">31-60 días</th>
                        <th className="n">61-90 días</th>
                        <th className="n">+90 días</th>
                        <th className="n">Total</th>
                        <th className="n">Límite</th>
                        <th className="n">Uso del límite</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="n">{usd(sel.c.ar[0] || 0)}</td>
                        <td className="n">{usd(sel.c.ar[1] || 0)}</td>
                        <td className="n">{usd(sel.c.ar[2] || 0)}</td>
                        <td className={`n ${(sel.c.ar[3] || 0) + (sel.c.ar[4] || 0) > 0 ? 't-dn' : ''}`}>
                          {usd((sel.c.ar[3] || 0) + (sel.c.ar[4] || 0))}
                        </td>
                        <td className="n"><b>{usd(sel.bal)}</b></td>
                        <td className={`n ${sel.bal > sel.c.limit ? 't-dn' : ''}`}>{usd(sel.c.limit)}</td>
                        <td className={`n ${sel.bal > sel.c.limit ? 't-dn' : ''}`}>
                          {pct(sel.bal / sel.c.limit)}
                          {sel.bal > sel.c.limit && <span className="tag a" style={{ marginLeft: 6 }}>Excedido</span>}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* Active alerts */}
          {sel.alerts.length > 0 && (
            <div className="grid" style={{ marginBottom: 16 }}>
              <section className="card">
                <h3>Alertas activas</h3>
                <div className="tw">
                  <table>
                    <tbody>
                      {sel.alerts.map((a, i) => (
                        <tr key={i}>
                          <td><b>{a.t}</b></td>
                          <td>{esc(a.msg)}</td>
                          <td className="n">
                            <span className={`tag ${a.sev === 2 ? 'a' : 'n'}`}>
                              {a.sev === 2 ? 'Crítica' : 'Atención'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </>
  )
}
