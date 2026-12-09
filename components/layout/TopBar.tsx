'use client'
import { useFilters } from '@/lib/store/filters'
import { useUrlSync } from '@/lib/store/useUrlSync'
import { ZONES, CH, LN, MODS } from '@/lib/nav/modules'
import { getDataset } from '@/lib/data/singleton'
import { Suspense } from 'react'

// months for dateTo picker: index 12-34 (ene-2025 to nov-2026)
const MONTH_OPTS: { label: string; value: number }[] = []
for (let m = 12; m <= 34; m++) {
  const year = 2024 + Math.floor(m / 12)
  const mon = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][m % 12]
  MONTH_OPTS.push({ label: `${mon} ${year}`, value: m })
}

function TopBarInner({ modulo, hoja }: { modulo?: string; hoja?: string }) {
  useUrlSync()
  const { y, z, ch, vend, line, dateTo, setY, setZ, setCh, setVend, setLine, setDateTo, clear } = useFilters()
  const ds = getDataset()

  const mod = MODS.find(m => m.id === modulo)
  const sheet = mod?.sheets.find(s => s.id === hoja)

  const toggleTheme = () => {
    if (typeof document === 'undefined') return
    const current = document.documentElement.dataset.theme
    let next: string
    if (!current) {
      next = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark'
    } else {
      next = current === 'dark' ? 'light' : 'dark'
    }
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('cognis-theme', next) } catch (e) { /* noop */ }
  }

  const hasActiveFilter = z >= 0 || ch >= 0 || vend >= 0 || line >= 0

  const chips: { label: string; onRemove: () => void }[] = []
  if (z >= 0) chips.push({ label: `Zona: ${ZONES[z]}`, onRemove: () => setZ(-1) })
  if (ch >= 0) chips.push({ label: `Canal: ${CH[ch]}`, onRemove: () => setCh(-1) })
  if (vend >= 0) chips.push({ label: `Vendedor: ${ds.VEND[vend]?.n ?? vend}`, onRemove: () => setVend(-1) })
  if (line >= 0) chips.push({ label: `Línea: ${LN[line]}`, onRemove: () => setLine(-1) })

  return (
    <div className="top">
      <div className="crumb">
        {mod ? mod.t : 'Inicio'}
        {sheet && <span> / {sheet.t}</span>}
        {!sheet && mod?.id === 'inicio' && <span> · Altamar Distribuciones</span>}
      </div>
      <div className="filters">
        {/* Year segmented control */}
        <div className="seg">
          <button type="button" data-y="2026" className={y === 2026 ? 'on' : ''} onClick={() => setY(2026)}>
            2026 <small>ene-nov</small>
          </button>
          <button type="button" data-y="2025" className={y === 2025 ? 'on' : ''} onClick={() => setY(2025)}>
            2025
          </button>
        </div>

        {/* Datos al cutoff */}
        <select
          className="filter-dateto"
          value={dateTo}
          onChange={e => setDateTo(+e.target.value)}
          aria-label="Datos al"
          title="Corte de datos"
        >
          {MONTH_OPTS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        {/* Zone */}
        <select value={z} onChange={e => setZ(+e.target.value)} aria-label="Zona">
          <option value="-1">Todas las zonas</option>
          {ZONES.map((zone, i) => <option key={i} value={i}>{zone}</option>)}
        </select>

        {/* Channel */}
        <select value={ch} onChange={e => setCh(+e.target.value)} aria-label="Canal">
          <option value="-1">Todos los canales</option>
          {CH.map((canal, i) => <option key={i} value={i}>{canal}</option>)}
        </select>

        {/* Vendor */}
        <select className="filter-vend" value={vend} onChange={e => setVend(+e.target.value)} aria-label="Vendedor">
          <option value="-1">Todos los vendedores</option>
          {ds.VEND.map((v, i) => <option key={i} value={i}>{v.n}</option>)}
        </select>

        {/* Product line */}
        <select className="filter-line" value={line} onChange={e => setLine(+e.target.value)} aria-label="Línea">
          <option value="-1">Todas las líneas</option>
          {LN.map((l, i) => <option key={i} value={i}>{l}</option>)}
        </select>

        {hasActiveFilter && (
          <button type="button" className="clear" onClick={clear}>Limpiar</button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          style={{ border: '1px solid var(--line)', background: 'var(--panel)', borderRadius: 10, minHeight: 40, padding: '0 12px', cursor: 'pointer' }}
          aria-label="Cambiar tema"
        >
          ◑
        </button>
      </div>

      {/* Filter chips */}
      {chips.length > 0 && (
        <div className="filter-chips">
          {chips.map((c, i) => (
            <span key={i} className="fchip">
              {c.label}
              <button type="button" onClick={c.onRemove} aria-label={`Quitar ${c.label}`}>×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export default function TopBar({ modulo, hoja }: { modulo?: string; hoja?: string }) {
  return (
    <Suspense fallback={<div className="top" />}>
      <TopBarInner modulo={modulo} hoja={hoja} />
    </Suspense>
  )
}
