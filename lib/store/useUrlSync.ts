'use client'
import { useEffect } from 'react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { useFilters, type Tour } from './filters'

export function useUrlSync() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { y, z, ch, vend, line, dateTo, tour, setY, setZ, setCh, setVend, setLine, setDateTo, setTour } = useFilters()

  // Read from URL on mount
  useEffect(() => {
    const yParam = searchParams.get('y')
    const zParam = searchParams.get('z')
    const chParam = searchParams.get('ch')
    const vendParam = searchParams.get('vend')
    const lineParam = searchParams.get('line')
    const dateToParam = searchParams.get('dateTo')
    const tourParam = searchParams.get('tour')
    if (yParam === '2025' || yParam === '2026') setY(+yParam as 2025 | 2026)
    if (zParam !== null) setZ(+zParam)
    if (chParam !== null) setCh(+chParam)
    if (vendParam !== null) setVend(+vendParam)
    if (lineParam !== null) setLine(+lineParam)
    if (dateToParam !== null) setDateTo(+dateToParam)
    if (tourParam) setTour(tourParam as Tour)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // only on mount

  // Write to URL on change
  useEffect(() => {
    const params = new URLSearchParams()
    if (y !== 2026) params.set('y', String(y))
    if (z >= 0) params.set('z', String(z))
    if (ch >= 0) params.set('ch', String(ch))
    if (vend >= 0) params.set('vend', String(vend))
    if (line >= 0) params.set('line', String(line))
    if (dateTo !== 34) params.set('dateTo', String(dateTo))
    if (tour !== 'todo') params.set('tour', tour)
    const qs = params.toString()
    const newUrl = qs ? `${pathname}?${qs}` : pathname
    router.replace(newUrl, { scroll: false })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [y, z, ch, vend, line, dateTo, tour, pathname])
}
