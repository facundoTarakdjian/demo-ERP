export interface Filters {
  y: 2025 | 2026
  z: number    // zone index, -1 = all
  ch: number   // channel index, -1 = all
  vend: number // vendor index, -1 = all
  line: number // line index, -1 = all
  dateTo: number // month index cutoff (12-34), default 34
}

export interface Period {
  a: number; b: number; pa: number; pb: number; n: number
  lab: string; py: number; end: Date
}
