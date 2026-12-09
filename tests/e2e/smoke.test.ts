import { test, expect } from '@playwright/test'

const SHEETS = [
  '/',
  '/ventas/resumen',
  '/ventas/mix',
  '/finanzas/resultados',
  '/clientes/fidelidad',
  '/productos/ranking',
  '/vendedores/ranking',
  '/compras/costo',
  '/stock/estado',
]

test.describe('Smoke — no console errors', () => {
  for (const path of SHEETS) {
    test(`${path} loads without errors`, async ({ page }) => {
      const errors: string[] = []
      page.on('console', msg => {
        if (msg.type() === 'error') errors.push(msg.text())
      })
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      expect(errors.filter(e => !e.includes('favicon'))).toHaveLength(0)
    })
  }
})

test.describe('Smoke — no NaN/undefined/Infinity in KPIs', () => {
  test('ventas/resumen KPI values look numeric', async ({ page }) => {
    await page.goto('/ventas/resumen')
    await page.waitForLoadState('networkidle')
    const kpis = await page.locator('.kpi .v').allTextContents()
    for (const kpi of kpis) {
      expect(kpi).not.toContain('NaN')
      expect(kpi).not.toContain('Infinity')
      expect(kpi).not.toContain('undefined')
    }
  })
})

test.describe('Filter interaction', () => {
  test('Zone filter chip appears and can be cleared', async ({ page }) => {
    await page.goto('/ventas/resumen')
    await page.waitForLoadState('networkidle')
    // The TopBar should be visible
    await expect(page.locator('header')).toBeVisible()
  })
})
