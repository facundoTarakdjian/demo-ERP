'use client'
import { create } from 'zustand'

export type Tour = 'todo' | 'direccion' | 'comercial' | 'operaciones'

export interface FilterState {
  y: 2025 | 2026
  z: number    // zone index, -1 = all
  ch: number   // channel index, -1 = all
  vend: number // vendor index, -1 = all
  line: number // line index, -1 = all
  dateTo: number // month index cutoff (12-34), default 34
  tour: Tour
  // Sheet-level state (not in URL)
  vm: string   // ventas view mode
  alT: string  // alert type filter
  alS: string  // alert severity filter
  pg: string   // products page: 'sku'|'fam'|'line'
  ps: string   // sort column
  pd: number   // sort direction
  pq: string   // product search
  va: number   // vendor A for comparison
  vb: number   // vendor B for comparison
  cl: number   // line index for cost chart
  stT: string  // stock tab
  sq: string   // stock search
  hc: number   // current client for historia
  hq: string   // historia search
  lv: number   // llamar - vendor filter
  rk: string   // ranking criteria
  cxF: number  // cross-sell family filter
  fl: number   // forecast line
  cfw: string  // cash flow week
}

interface FilterActions {
  setY: (y: 2025 | 2026) => void
  setZ: (z: number) => void
  setCh: (ch: number) => void
  setVend: (vend: number) => void
  setLine: (line: number) => void
  setDateTo: (dateTo: number) => void
  setTour: (tour: Tour) => void
  set: (key: keyof FilterState, value: FilterState[keyof FilterState]) => void
  clear: () => void
}

const defaults: FilterState = {
  y: 2026, z: -1, ch: -1, vend: -1, line: -1, dateTo: 34, tour: 'todo',
  vm: 'mes', alT: 'Todas', alS: 'Todas',
  pg: 'sku', ps: 'n', pd: -1, pq: '',
  va: -1, vb: -1, cl: 0,
  stT: 'rep', sq: '', hc: -1, hq: '',
  lv: -1, rk: 'at', cxF: -1, fl: -1, cfw: 'sem',
}

export const useFilters = create<FilterState & FilterActions>((set) => ({
  ...defaults,
  setY: (y) => set({ y }),
  setZ: (z) => set({ z }),
  setCh: (ch) => set({ ch }),
  setVend: (vend) => set({ vend }),
  setLine: (line) => set({ line }),
  setDateTo: (dateTo) => set({ dateTo }),
  setTour: (tour) => {
    set({ tour })
    try { localStorage.setItem('cognis-tour', tour) } catch (e) { /* noop */ }
  },
  set: (key, value) => set({ [key]: value } as Partial<FilterState>),
  clear: () => set({ z: -1, ch: -1, vend: -1, line: -1 }),
}))

// Initialize tour from localStorage (client-side only)
if (typeof window !== 'undefined') {
  try {
    const t = localStorage.getItem('cognis-tour') as Tour | null
    if (t && ['todo', 'direccion', 'comercial', 'operaciones'].includes(t)) {
      useFilters.setState({ tour: t })
    }
  } catch (e) { /* noop */ }
}
