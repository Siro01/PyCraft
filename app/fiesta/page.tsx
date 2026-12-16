import { redirect } from 'next/navigation'
import Header from '@/components/layout/Header'
import FiestaAlumno from '@/components/game/fiesta/FiestaAlumno'
import FiestaPrueba from '@/components/game/fiesta/FiestaPrueba'
import { isLocalMode } from '@/lib/local-mode'

export const metadata = { title: 'Fiesta de despedida · PySQLBossRush' }
export const dynamic = 'force-dynamic'

// La carpa del Acto IV: la Fiesta de despedida del taller (el «kahoot» de
// PyCraft). El alumno entra desde acá; el docente va a la pantalla del proyector.

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen desk-theme">
      <Header />
      <main className="mx-auto px-4 py-6" style={{ maxWidth: 1000 }}>{children}</main>
    </div>
  )
}

export default async function FiestaPage() {
  if (isLocalMode()) return <Marco><FiestaPrueba rol="alumno" bots={false} /></Marco>

  const { createClient } = await import('@/lib/supabase/server')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: perfil } = await supabase.from('profiles').select('role, aula_id').eq('id', user.id).maybeSingle()
  if (perfil?.role === 'admin') redirect('/fiesta/host')

  // El apodo sugerido es el alias de su mazo (nunca el nombre completo).
  const { data: proyecto } = await supabase.from('area_proyectos').select('alias').eq('user_id', user.id).maybeSingle()
  const alias = String((proyecto as { alias?: string | null } | null)?.alias ?? '').trim()

  if (!perfil?.aula_id) {
    return <Marco><p style={{ fontFamily: 'var(--font-text), monospace', fontSize: 20 }}>La fiesta es por aula, y tu cuenta todavía no tiene una. Avisale al profe.</p></Marco>
  }
  return <Marco><FiestaAlumno aulaId={perfil.aula_id as string} uid={user.id} apodoSugerido={alias} /></Marco>
}
