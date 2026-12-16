import { notFound } from 'next/navigation'
import Header from '@/components/layout/Header'
import FiestaPrueba from '@/components/game/fiesta/FiestaPrueba'

// ─────────────────────────────────────────────────────────────────────────
// PÁGINA DE PRUEBA — solo en desarrollo. La Fiesta sin cuenta:
// · /dev/fiesta?rol=docente&bots=1 → el proyector, con «+5 bots».
// · /dev/fiesta (en otras pestañas) → cada una es un alumno.
// ─────────────────────────────────────────────────────────────────────────

export const metadata = { title: 'Fiesta (prueba)' }

export default async function FiestaDevPage({ searchParams }: { searchParams: Promise<{ rol?: string; bots?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { rol, bots } = await searchParams
  if (rol === 'docente') return <FiestaPrueba rol="docente" bots={bots === '1'} />
  return (
    <div className="min-h-screen desk-theme">
      <Header />
      <main className="mx-auto px-4 py-6" style={{ maxWidth: 1000 }}>
        <FiestaPrueba rol="alumno" bots={false} />
      </main>
    </div>
  )
}
