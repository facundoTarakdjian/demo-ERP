import AppShell from '@/components/layout/AppShell'
import HomeSheet from '@/sheets/home/HomeSheet'
import Footer from '@/components/layout/Footer'

export default function HomePage() {
  return (
    <AppShell modulo="inicio">
      <main className="content fade" id="view">
        <HomeSheet />
      </main>
      <Footer />
    </AppShell>
  )
}
