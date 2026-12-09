'use client'
import { useRef, useEffect, useCallback } from 'react'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ChartOption = Record<string, any>

interface ChartProps {
  option: ChartOption
  style?: React.CSSProperties
  className?: string
  onEvents?: Record<string, (params: unknown) => void>
}

export default function Chart({ option, style, className, onEvents }: ChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartRef = useRef<any>(null)

  const init = useCallback(async () => {
    if (!ref.current) return
    const core = await import('echarts/core')
    const charts = await import('echarts/charts')
    const components = await import('echarts/components')
    const renderers = await import('echarts/renderers')

    core.use([
      charts.BarChart, charts.LineChart, charts.ScatterChart, charts.PieChart,
      charts.HeatmapChart, charts.TreemapChart, charts.RadarChart,
      components.GridComponent, components.TooltipComponent, components.LegendComponent,
      components.MarkLineComponent, components.MarkPointComponent, components.MarkAreaComponent,
      components.VisualMapComponent, components.DataZoomComponent, components.TitleComponent,
      renderers.SVGRenderer,
    ])

    if (chartRef.current) {
      chartRef.current.dispose()
    }

    chartRef.current = core.init(ref.current, null, { renderer: 'svg' })
    chartRef.current.setOption(option)

    if (onEvents) {
      Object.entries(onEvents).forEach(([event, handler]) => {
        chartRef.current!.on(event, handler as (params: unknown) => void)
      })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    init()
    const ro = new ResizeObserver(() => chartRef.current?.resize())
    if (ref.current) ro.observe(ref.current)
    return () => {
      ro.disconnect()
      chartRef.current?.dispose()
      chartRef.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(option, { notMerge: true })
    }
  }, [option])

  // Listen for theme changes
  useEffect(() => {
    const observer = new MutationObserver(() => {
      init()
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [init])

  return <div ref={ref} style={{ width: '100%', height: '100%', ...style }} className={className} />
}
