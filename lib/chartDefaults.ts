import type { EChartsOption } from 'echarts'
import type { Palette } from './palette'
import { ax, axp } from './format'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ChartOption = Record<string, any>
export const asOption = (o: ChartOption): EChartsOption => o as EChartsOption

export const tip = (T: Palette) => ({
  backgroundColor: T.panel, borderColor: T.line, borderWidth: 1, padding: [8, 12] as [number, number],
  textStyle: { color: T.ink, fontSize: 12, fontFamily: 'Inter, Arial, sans-serif' },
  extraCssText: 'border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.12)',
})

export const xc = (T: Palette, data: string[], o: Record<string, unknown> = {}) => ({
  type: 'category' as const, data,
  axisLine: { lineStyle: { color: T.line } },
  axisTick: { show: false },
  axisLabel: { color: T.mut, fontSize: 11, hideOverlap: true },
  ...o,
})

export const yv = (T: Palette, fmt?: (v: number) => string, o: Record<string, unknown> = {}) => ({
  type: 'value' as const,
  splitLine: { lineStyle: { color: T.grid } },
  axisLabel: { color: T.mut, fontSize: 11, formatter: fmt || ax },
  ...o,
})

export const ycat = (T: Palette, data: string[], o: Record<string, unknown> = {}) => ({
  type: 'category' as const, data,
  axisLine: { show: false }, axisTick: { show: false },
  axisLabel: { color: T.ink, fontSize: 12 },
  ...o,
})

export const baseGrid = { left: 6, right: 14, top: 26, bottom: 6, containLabel: true }

export const baseChartOpts = (T: Palette) => ({
  animationDuration: 700,
  animationEasing: 'cubicOut' as const,
  textStyle: { fontFamily: 'Inter, Helvetica Neue, Arial, sans-serif', color: T.mut },
  grid: baseGrid,
  tooltip: {
    ...tip(T),
    trigger: 'axis' as const,
    valueFormatter: (v: unknown) => typeof v === 'number' ? ax(v) : String(v),
  },
})

export { ax, axp }
