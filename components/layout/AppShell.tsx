'use client'
import { useEffect, useState } from 'react'
import { useFilters } from '@/lib/store/filters'
import { MODS, TOURS } from '@/lib/nav/modules'
import Sidebar from './Sidebar'
import TopBar from './TopBar'
import PageTransition from './PageTransition'
import { useRouter } from 'next/navigation'

export default function AppShell({ children, modulo, hoja }: {
  children: React.ReactNode
  modulo?: string
  hoja?: string
}) {
  const [presMode, setPresMode] = useState(false)
  const router = useRouter()
  const { tour, setZ, setCh, setVend, setLine, set } = useFilters()

  const togglePres = () => {
    const next = !presMode
    setPresMode(next)
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('pres', next)
      if (next && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => { /* noop */ })
      } else if (!next && document.fullscreenElement) {
        document.exitFullscreen().catch(() => { /* noop */ })
      }
    }
  }

  // Keyboard navigation in presentation mode
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!presMode || /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return
      const tourMods = TOURS[tour]?.[1] ?? TOURS.todo[1]
      const seq: [string, string][] = []
      tourMods.forEach(mi => {
        const m = MODS.find(x => x.id === mi)
        if (!m) return
        if (!m.sheets.length) seq.push([mi, ''])
        else m.sheets.forEach(s => seq.push([mi, s.id]))
      })
      const i = seq.findIndex(([mi, si]) => mi === modulo && (si === hoja || !si))
      const nx = e.key === 'ArrowRight' ? seq[i + 1] : e.key === 'ArrowLeft' ? seq[i - 1] : null
      if (nx) {
        const [nm, ns] = nx
        router.push(nm === 'inicio' ? '/' : `/${nm}/${ns}`)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [presMode, tour, modulo, hoja, router])

  // Event delegation for data-z / data-vend / data-line / data-cli click-through
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest('[data-z],[data-vend],[data-line],[data-cli]')
      if (!t) return
      const el = t as HTMLElement
      if (el.dataset.z !== undefined) { setZ(+el.dataset.z!); e.preventDefault() }
      else if (el.dataset.vend !== undefined) { setVend(+el.dataset.vend!); e.preventDefault() }
      else if (el.dataset.line !== undefined) { setLine(+el.dataset.line!); e.preventDefault() }
      else if (el.dataset.cli !== undefined) {
        set('hc', +el.dataset.cli!)
        router.push('/clientes/historia')
        e.preventDefault()
      }
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [setZ, setCh, setVend, setLine, set, router])

  return (
    <div className="app" id="app">
      <Sidebar modulo={modulo} hoja={hoja} presMode={presMode} onPresMode={togglePres} />
      <div className="main">
        <TopBar modulo={modulo} hoja={hoja} />
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  )
}
