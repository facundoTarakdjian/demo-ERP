import { notFound } from 'next/navigation'
import { MODS } from '@/lib/nav/modules'
import AppShell from '@/components/layout/AppShell'
import Footer from '@/components/layout/Footer'
import { getSheetComponent } from '@/sheets'

interface PageProps {
  params: Promise<{ modulo: string; hoja: string }>
}

export async function generateStaticParams() {
  const params: { modulo: string; hoja: string }[] = []
  for (const mod of MODS) {
    for (const sheet of mod.sheets) {
      params.push({ modulo: mod.id, hoja: sheet.id })
    }
  }
  return params
}

export default async function SheetPage({ params }: PageProps) {
  const { modulo, hoja } = await params
  const mod = MODS.find(m => m.id === modulo)
  if (!mod) return notFound()
  const sheet = mod.sheets.find(s => s.id === hoja)
  if (!sheet) return notFound()

  const SheetComp = getSheetComponent(modulo, hoja)

  return (
    <AppShell modulo={modulo} hoja={hoja}>
      <main className="content fade" id="view">
        <SheetComp />
      </main>
      <Footer />
    </AppShell>
  )
}
