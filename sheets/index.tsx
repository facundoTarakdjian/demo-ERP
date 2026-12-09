import dynamic from 'next/dynamic'
import type { ComponentType } from 'react'

const sheetMap: Record<string, ComponentType> = {
  // Ventas (existing)
  'ventas/resumen': dynamic(() => import('./ventas/Resumen')),
  'ventas/presupuesto': dynamic(() => import('./ventas/Presupuesto')),
  'ventas/zonas': dynamic(() => import('./ventas/Zonas')),
  'ventas/variacion': dynamic(() => import('./ventas/Variacion')),
  'ventas/estacionalidad': dynamic(() => import('./ventas/Estacionalidad')),
  'ventas/pronostico': dynamic(() => import('./ventas/Pronostico')),

  // Finanzas
  'finanzas/resultados': dynamic(() => import('./finanzas/Resultados')),
  'finanzas/mensual': dynamic(() => import('./finanzas/Mensual')),
  'finanzas/rentabilidad': dynamic(() => import('./finanzas/Rentabilidad')),
  'finanzas/caja': dynamic(() => import('./finanzas/Caja')),
  'finanzas/proyeccion': dynamic(() => import('./finanzas/Proyeccion')),
  'finanzas/capital': dynamic(() => import('./finanzas/Capital')),
  'finanzas/cobranzas': dynamic(() => import('./finanzas/Cobranzas')),

  // Clientes
  'clientes/cartera': dynamic(() => import('./clientes/Cartera')),
  'clientes/alertas': dynamic(() => import('./clientes/Alertas')),
  'clientes/historia': dynamic(() => import('./clientes/Historia')),
  'clientes/perdidos': dynamic(() => import('./clientes/Perdidos')),
  'clientes/llamar': dynamic(() => import('./clientes/Llamar')),
  'clientes/cruzada': dynamic(() => import('./clientes/Cruzada')),

  // Productos
  'productos/margenes': dynamic(() => import('./productos/Margenes')),
  'productos/descuentos': dynamic(() => import('./productos/Descuentos')),
  'productos/penetracion': dynamic(() => import('./productos/Penetracion')),
  'productos/abcxyz': dynamic(() => import('./productos/Abcxyz')),
  'productos/ciclo': dynamic(() => import('./productos/Ciclo')),
  'productos/explorador': dynamic(() => import('./productos/Explorador')),

  // Vendedores
  'vendedores/ranking': dynamic(() => import('./vendedores/Ranking')),
  'vendedores/cuota': dynamic(() => import('./vendedores/Cuota')),
  'vendedores/cartera': dynamic(() => import('./vendedores/Cartera')),
  'vendedores/cara': dynamic(() => import('./vendedores/Cara')),
  'vendedores/precios': dynamic(() => import('./vendedores/Precios')),
  'vendedores/comisiones': dynamic(() => import('./vendedores/Comisiones')),

  // Compras
  'compras/compras': dynamic(() => import('./compras/Compras')),
  'compras/proveedores': dynamic(() => import('./compras/Proveedores')),
  'compras/costos': dynamic(() => import('./compras/Costos')),
  'compras/gastos': dynamic(() => import('./compras/Gastos')),
  'compras/ordenes': dynamic(() => import('./compras/Ordenes')),

  // Stock
  'stock/situacion': dynamic(() => import('./stock/Situacion')),
  'stock/reposicion': dynamic(() => import('./stock/Reposicion')),
  'stock/quiebres': dynamic(() => import('./stock/Quiebres')),
  'stock/sobrestock': dynamic(() => import('./stock/Sobrestock')),
  'stock/depositos': dynamic(() => import('./stock/Depositos')),
}

function Placeholder() {
  return <div className="scope">Esta hoja se implementa en la siguiente etapa.</div>
}

export function getSheetComponent(modulo: string, hoja: string): ComponentType {
  return sheetMap[`${modulo}/${hoja}`] ?? Placeholder
}
