import { redirect } from 'next/navigation'
import FiestaHost, { type AulaFiesta } from '@/components/game/fiesta/FiestaHost'
import FiestaPrueba from '@/components/game/fiesta/FiestaPrueba'
import { isLocalMode } from '@/lib/local-mode'

export const metadata = { title: 'Fiesta · proyector' }
export const dynamic = 'force-dynamic'

// La pantalla del docente para la Fiesta (solo docente, en el proyector).
export default async function FiestaHostPage() {
  if (isLocalMode()) return <FiestaPrueba rol="docente" bots />

  const { createClient } = await import('@/lib/supabase/server')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (me?.role !== 'admin') redirect('/fiesta')

  const { data } = await supabase.from('aulas').select('id, nombre, turno').order('nombre')
  const aulas: AulaFiesta[] = ((data ?? []) as { id: string; nombre: string; turno: string | null }[]).map((a) => ({ id: a.id, nombre: a.nombre, turno: a.turno ?? '' }))
  return <FiestaHost aulas={aulas} />
}
