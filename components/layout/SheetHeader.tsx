'use client'
import Link from 'next/link'
import { useFilters } from '@/lib/store/filters'
import { getPeriod } from '@/lib/models/period'
import { ZONES, CH, LN, type ModuleDef, type SheetDef } from '@/lib/nav/modules'
import { getDataset } from '@/lib/data/singleton'

interface Props {
  mod: ModuleDef
  sheet: SheetDef
  find?: string   // the hallazgo (dynamic insight)
  note?: string   // scope note
}

export default function SheetHeader({ mod, sheet, find, note }: Props) {
  const { y, z, ch, vend, line, dateTo } = useFilters()
  const ds = getDataset()
  const p = getPeriod({ y, z, ch, vend, line, dateTo })
  const scopeParts = [
    z >= 0 ? ZONES[z] : '',
    ch >= 0 ? CH[ch] : '',
    vend >= 0 ? ds.VEND[vend]?.n : '',
    line >= 0 ? LN[line] : '',
  ].filter(Boolean)
  const scopeTxt = scopeParts.join(' · ')

  return (
    <>
      <div className="hd" style={{ '--c': `var(--${mod.c})` } as React.CSSProperties}>
        <h1>
          <span className="pre">{mod.id === 'inicio' ? 'Altamar Distribuciones' : 'Módulo'}</span>
          <span className="br">[</span>{mod.h || mod.t}<span className="br">]</span>
        </h1>
        <div className="per">
          <b>{p.lab}</b>comparado con {p.py}{scopeTxt ? <><br />{scopeTxt}</> : null}
        </div>
      </div>
      {mod.sheets.length > 0 && (
        <nav className="sheets" aria-label={`Hojas de ${mod.t}`}>
          {mod.sheets.map(s => (
            <Link key={s.id} href={`/${mod.id}/${s.id}`} className={s.id === sheet.id ? 'on' : ''}>
              {s.t}
            </Link>
          ))}
        </nav>
      )}
      <div className="shd" style={{ '--c': `var(--${mod.c})` } as React.CSSProperties}>
        <h2>{sheet.h || sheet.t}</h2>
        {find && <p className="find" dangerouslySetInnerHTML={{ __html: find }} />}
        {note && <span className="scope">{note}</span>}
      </div>
    </>
  )
}
