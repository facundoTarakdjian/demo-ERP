'use client'
import Link from 'next/link'
import { useFilters } from '@/lib/store/filters'
import { MODS, TOURS, SVG_ICONS } from '@/lib/nav/modules'
import type { Tour } from '@/lib/store/filters'

function SvgIcon({ k, size = 17 }: { k: keyof typeof SVG_ICONS; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: SVG_ICONS[k] }}
    />
  )
}

interface SidebarProps {
  modulo?: string
  hoja?: string
  presMode?: boolean
  onPresMode?: () => void
}

export default function Sidebar({ modulo, hoja, presMode, onPresMode }: SidebarProps) {
  const { tour, setTour } = useFilters()
  const tourMods = TOURS[tour]?.[1] ?? TOURS.todo[1]

  return (
    <aside className="side">
      <Link href="/" className="brand">
        <svg className="mark" viewBox="0 0 40 40" fill="none" aria-label="Cognis">
          <path d="M13 7H7v26h6" stroke="#2F6178" strokeWidth="3.2" strokeLinecap="square" />
          <path d="M27 7h6v26h-6" stroke="#2F6178" strokeWidth="3.2" strokeLinecap="square" />
          <circle cx="20" cy="20" r="5" fill="#C26E55" />
        </svg>
        <span className="word">
          Cognis
          <small>Analytics · Demo</small>
        </span>
      </Link>

      <div className="co">
        <div className="co-av">A</div>
        <div>
          <b>Altamar Distribuciones</b>
          <span>Buenos Aires, Argentina</span>
        </div>
      </div>

      <nav className="nav" id="nav" aria-label="Módulos">
        {MODS.map(m => {
          const isOn = m.id === modulo
          const inTour = tourMods.includes(m.id)
          const href = m.id === 'inicio' ? '/' : `/${m.id}/${m.sheets[0]?.id ?? ''}`

          return (
            <div key={m.id}>
              <Link
                href={href}
                className={`${isOn ? 'on' : ''} ${inTour ? '' : 'off'}`}
                style={{ '--c': `var(--${m.c})` } as React.CSSProperties}
                title={m.t}
              >
                <span className="ic">
                  <SvgIcon k={m.ic} />
                </span>
                <span>{m.t}</span>
                {m.sheets.length > 0 && <small>{m.sheets.length}</small>}
              </Link>
              {isOn && m.sheets.length > 0 && (
                <div className="subs">
                  {m.sheets.map(s => (
                    <Link
                      key={s.id}
                      href={`/${m.id}/${s.id}`}
                      className={s.id === hoja ? 'on' : ''}
                    >
                      {s.t}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className="tour">
        <span>Recorrido</span>
        <select
          value={tour}
          onChange={e => setTour(e.target.value as Tour)}
          aria-label="Seleccionar recorrido"
        >
          {Object.entries(TOURS).map(([k, v]) => (
            <option key={k} value={k}>{v[0]}</option>
          ))}
        </select>
        <button type="button" className="present" onClick={onPresMode} aria-label="Modo presentación">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {presMode
              ? <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
              : <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
            }
          </svg>
          <span>Presentar</span>
        </button>
        <p className="note">Datos ficticios</p>
      </div>
    </aside>
  )
}
