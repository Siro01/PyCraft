import { notFound } from 'next/navigation'
import Header from '@/components/layout/Header'
import ProgramShell from '@/components/ui/ProgramShell'
import ExtraApp from '@/components/game/extras/ExtraApp'
import { getJefeExtra } from '@/lib/game/extras/jefes'

// Jefes extra del Acto III (repaso de SQL): explicación → práctica → pelea.
// Opcionales: no cambian el progreso del taller.

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const j = getJefeExtra(id)
  return { title: j ? `${j.nombre} · Extra` : 'Extra' }
}

export default async function ExtraPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const jefe = getJefeExtra(id)
  if (!jefe) notFound()
  return (
    <div className="min-h-screen desk-theme">
      <Header />
      <main className="mx-auto px-4 py-6" style={{ maxWidth: 1000 }}>
        <ProgramShell bodyClassName="p-3 sm:p-5">
          <ExtraApp jefe={jefe} />
        </ProgramShell>
      </main>
    </div>
  )
}
