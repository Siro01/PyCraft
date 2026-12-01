import { notFound } from 'next/navigation'
import Header from '@/components/layout/Header'
import ProgramShell from '@/components/ui/ProgramShell'
import AvatarApp from '@/components/game/avatar/AvatarApp'
import { HERRAMIENTAS_BASE, TODAS_LAS_HERRAMIENTAS } from '@/lib/game/avatar/avatar'

// ─────────────────────────────────────────────────────────────────────────
// PÁGINA DE PRUEBA — solo en desarrollo. Mi Avatar sin iniciar sesión: se
// guarda en este navegador. ?h=balde,espejo prueba con algunas herramientas
// (como si el docente las fuera prendiendo); sin ?h, todas.
// ─────────────────────────────────────────────────────────────────────────

export default async function AvatarDevPage({ searchParams }: { searchParams: Promise<{ h?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { h } = await searchParams
  const herramientas = h === undefined ? TODAS_LAS_HERRAMIENTAS : [...HERRAMIENTAS_BASE, ...h.split(',').filter(Boolean)]
  return (
    <div className="min-h-screen desk-theme">
      <Header />
      <main className="mx-auto px-4 py-6" style={{ maxWidth: 1200 }}>
        <ProgramShell>
          <AvatarApp herramientas={herramientas} nombre="alumno_demo" />
        </ProgramShell>
      </main>
    </div>
  )
}
