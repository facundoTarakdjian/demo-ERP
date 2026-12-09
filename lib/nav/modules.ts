export const ZONES = ['AMBA', 'Centro', 'Litoral', 'Cuyo', 'NOA', 'NEA', 'Patagonia']
export const CH = ['Supermercados', 'Autoservicios', 'Mayoristas', 'Perfumerías', 'Horeca']
export const BR = ['CD Buenos Aires', 'CD Córdoba', 'CD Rosario', 'CD Mendoza']
export const LN = ['Bebidas', 'Almacén', 'Desayuno', 'Limpieza', 'Cuidado personal', 'Snacks']

export const SVG_ICONS = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  fin: '<path d="M5 19v-8M11 19V5M17 19v-6M3 19h18"/>',
  sales: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  cli: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.7.7 2.7 2.4 3 5.2"/>',
  prod: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  vend: '<circle cx="12" cy="8.5" r="4.5"/><path d="M8.5 12.5L7 21l5-2.5 5 2.5-1.5-8.5"/>',
  buy: '<path d="M3 4h2.5l2.2 11h10.8l2-8H6.6"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
  stock: '<path d="M3 9l9-5 9 5v11H3zM7 20v-7h10v7M7 16.5h10"/>',
}

export function svgIcon(k: keyof typeof SVG_ICONS): string {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_ICONS[k]}</svg>`
}

export interface SheetDef { id: string; t: string; h?: string }
export interface ModuleDef { id: string; t: string; ic: keyof typeof SVG_ICONS; c: string; d?: string; h?: string; sheets: SheetDef[] }

export const MODS: ModuleDef[] = [
  { id: 'inicio', t: 'Inicio', ic: 'home', c: 'ink', sheets: [] },
  { id: 'finanzas', t: 'Finanzas', ic: 'fin', c: 'petrol', d: 'Resultados, rentabilidad, caja, capital de trabajo y cobranzas', sheets: [
    { id: 'resultados', t: 'Resultados', h: 'Estado de resultados' },
    { id: 'mensual', t: 'P&L mes a mes', h: 'Estado de resultados mes a mes' },
    { id: 'rentabilidad', t: 'Rentabilidad', h: 'Rentabilidad por cliente y canal' },
    { id: 'caja', t: 'Flujo de caja' },
    { id: 'proyeccion', t: 'Proyección 13 semanas', h: 'Proyección de caja a 13 semanas' },
    { id: 'capital', t: 'Capital de trabajo' },
    { id: 'cobranzas', t: 'Cobranzas', h: 'Cuenta corriente y cobranzas' },
  ]},
  { id: 'ventas', t: 'Ventas', ic: 'sales', c: 'terra', d: 'Presupuesto, zonas, variación por precio y volumen, pronóstico', sheets: [
    { id: 'resumen', t: 'Resumen', h: 'Resumen de ventas' },
    { id: 'presupuesto', t: 'Presupuesto y cierre', h: 'Cumplimiento de presupuesto y cierre proyectado' },
    { id: 'zonas', t: 'Zonas y canales', h: 'Ventas por zona, canal y centro de distribución' },
    { id: 'variacion', t: 'Precio, volumen y mix', h: 'Qué explica la variación de las ventas' },
    { id: 'estacionalidad', t: 'Estacionalidad', h: 'Estacionalidad y tendencia' },
    { id: 'pronostico', t: 'Pronóstico', h: 'Pronóstico de ventas' },
  ]},
  { id: 'clientes', t: 'Clientes', ic: 'cli', c: 'sage', d: 'Cartera, alertas, historia clínica, reactivación y venta cruzada', sheets: [
    { id: 'cartera', t: 'Cartera y segmentos' },
    { id: 'alertas', t: 'Alertas', h: 'Sistema de alertas de clientes' },
    { id: 'historia', t: 'Historia clínica', h: 'Historia clínica del cliente' },
    { id: 'perdidos', t: 'Perdidos a reactivar', h: 'Clientes perdidos para reactivar' },
    { id: 'llamar', t: 'A quién llamar', h: 'A quién llamar esta semana' },
    { id: 'cruzada', t: 'Venta cruzada' },
  ]},
  { id: 'productos', t: 'Productos', ic: 'prod', c: 'sand', d: 'Márgenes, descuentos, penetración, ABC-XYZ y ciclo de vida', sheets: [
    { id: 'margenes', t: 'Márgenes', h: 'Márgenes por línea y familia' },
    { id: 'descuentos', t: 'Descuentos', h: 'Descuentos y excepciones a la política' },
    { id: 'penetracion', t: 'Penetración y mix' },
    { id: 'abcxyz', t: 'ABC-XYZ', h: 'Matriz ABC-XYZ' },
    { id: 'ciclo', t: 'Crecimiento', h: 'Crecimiento y ciclo de vida de productos' },
    { id: 'explorador', t: 'Explorador', h: 'Explorador de productos' },
  ]},
  { id: 'vendedores', t: 'Vendedores', ic: 'vend', c: 'wine', d: 'Ranking, cuota, cartera, disciplina de precios y comisiones', sheets: [
    { id: 'ranking', t: 'Ranking', h: 'Ranking de vendedores' },
    { id: 'cuota', t: 'Cuota mes a mes' },
    { id: 'cartera', t: 'Cartera', h: 'Salud de la cartera de cada vendedor' },
    { id: 'cara', t: 'Cara a cara', h: 'Comparación cara a cara' },
    { id: 'precios', t: 'Disciplina de precios' },
    { id: 'comisiones', t: 'Comisiones', h: 'Liquidación de comisiones estimada' },
  ]},
  { id: 'compras', t: 'Compras y costos', h: 'Compras', ic: 'buy', c: 'mist', d: 'Proveedores, costos contra precios, gastos y órdenes', sheets: [
    { id: 'compras', t: 'Compras', h: 'Compras del período' },
    { id: 'proveedores', t: 'Proveedores', h: 'Desempeño de proveedores' },
    { id: 'costos', t: 'Costos y precios', h: 'Costos de compra contra precios de venta' },
    { id: 'gastos', t: 'Gastos operativos' },
    { id: 'ordenes', t: 'Órdenes abiertas', h: 'Órdenes de compra abiertas' },
  ]},
  { id: 'stock', t: 'Stock', ic: 'stock', c: 'graph', d: 'Cobertura, reposición, quiebres, sobrestock y depósitos', sheets: [
    { id: 'situacion', t: 'Situación', h: 'Situación del inventario' },
    { id: 'reposicion', t: 'Reposición', h: 'Qué pedir y hasta cuándo' },
    { id: 'quiebres', t: 'Quiebres proyectados' },
    { id: 'sobrestock', t: 'Sobrestock', h: 'Sobrestock y capital inmovilizado' },
    { id: 'depositos', t: 'Depósitos', h: 'Stock por centro de distribución y rebalanceo' },
  ]},
]

export const TOURS: Record<string, [string, string[]]> = {
  todo: ['Completo', MODS.map(m => m.id)],
  direccion: ['Dirección', ['inicio', 'finanzas', 'ventas', 'clientes']],
  comercial: ['Comercial', ['inicio', 'ventas', 'clientes', 'productos', 'vendedores']],
  operaciones: ['Operaciones', ['inicio', 'productos', 'compras', 'stock']],
}
