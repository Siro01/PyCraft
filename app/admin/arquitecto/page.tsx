import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getTestUserIds } from '@/lib/test-student/server'
import Header from '@/components/layout/Header'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'
import SimuladorArquitecto, { type MazoSimulador } from './SimuladorArquitecto'

export const metadata = { title: 'Arquitecto · simulador' }
export const dynamic = 'force-dynamic'

// Simulador de la batalla final (solo docente): elegís tu mazo o el de un
// alumno (por turno) y jugás la pelea entera. No guarda nada en ninguna cuenta.
export default async function SimuladorArquitectoPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: me } = await supabase.from('profiles').select('username, role').eq('id', user.id).single()
  if (me?.role !== 'admin') redirect('/dashboard')

  const testIds = await getTestUserIds(supabase)
  const [{ data: perfiles }, { data: aulas }, { data: proyectos }] = await Promise.all([
    supabase.from('profiles').select('id, role, aula_id'),
    supabase.from('aulas').select('id, nombre, turno'),
    supabase.from('area_proyectos').select('user_id, alias, publicado, publicado_snapshot').eq('publicado', true),
  ])
  const aulaDe = new Map((aulas ?? []).map((a: { id: string; nombre: string; turno: string }) => [a.id, a]))
  const perfilDe = new Map((perfiles ?? []).map((p: { id: string; role: string; aula_id: string | null }) => [p.id, p]))

  const mazos: MazoSimulador[] = []
  for (const p of (proyectos ?? []) as { user_id: string; alias: string | null; publicado_snapshot: FotoPublicada | null }[]) {
    if (!p.publicado_snapshot) continue
    const perfil = perfilDe.get(p.user_id)
    const aula = perfil?.aula_id ? aulaDe.get(perfil.aula_id) : undefined
    const mio = p.user_id === user.id
    mazos.push({
      key: p.user_id,
      alias: mio ? 'Mi mazo' : String(p.publicado_snapshot.alias || p.alias || '').trim() || 'Sin alias',
      titulo: p.publicado_snapshot.titulo || 'Sin título',
      turno: mio ? 'docente' : testIds.has(p.user_id) ? 'test' : aula?.turno ?? 'sin aula',
      aula: mio ? '' : testIds.has(p.user_id) ? 'TEST' : aula?.nombre ?? 'sin aula',
      completado: !!p.publicado_snapshot.completado_por_docente,
      foto: p.publicado_snapshot,
    })
  }
  mazos.sort((a, b) => (a.turno === 'docente' ? -1 : b.turno === 'docente' ? 1 : a.alias.localeCompare(b.alias)))

  return (
    <div className="min-h-screen flex flex-col desk-theme">
      <Header username={me?.username ?? 'docente'} role="admin" />
      <main className="flex-1 mx-auto w-full px-4 py-5" style={{ maxWidth: 1180 }}>
        <SimuladorArquitecto mazos={mazos} tengoMazo={mazos.some((m) => m.turno === 'docente')} />
      </main>
    </div>
  )
}
