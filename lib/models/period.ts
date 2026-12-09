import type { Filters, Period } from './types'

export const TODAY = new Date(2026, 11, 3)

export const BADJ = (m: number): number => m < 24 ? -0.02 : 0

const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

function monthLabel(m: number): string {
  const year = 2024 + Math.floor(m / 12)
  return MONTH_NAMES[m % 12] + '\u00a0' + year
}

export function getPeriod(filters: Filters): Period {
  const { y, dateTo = 34 } = filters
  const a = (y - 2024) * 12
  const maxB = y === 2026 ? 34 : 23
  const b = Math.min(maxB, Math.max(a, dateTo))
  const isDefaultEnd = (b === maxB)

  const labStart = MONTH_NAMES[a % 12]
  const labEnd = monthLabel(b)
  const lab = isDefaultEnd
    ? (y === 2026 ? 'Ene\u2013Nov\u00a02026' : 'Ene\u2013Dic\u00a02025')
    : labStart + '\u2013' + labEnd

  const endDay = y === 2026
    ? new Date(2024 + Math.floor(b / 12), b % 12 + 1, 0)
    : new Date(2025, 11, 31)

  return {
    a, b, pa: a - 12, pb: b - 12,
    n: b - a + 1,
    lab,
    py: y - 1,
    end: endDay,
  }
}
