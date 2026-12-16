import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getTestUserIds } from '@/lib/test-student/server'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'
import PruebaArquitecto, { type MazoPrueba, type SinMazo } from './PruebaArquitecto'

export const metadata = { title: 'Arquitecto · prueba de mazos' }
export const dynamic = 'force-dynamic'

// Solo docente. Lee los mazos publicados (con los permisos de admin de
// siempre) y los prueba contra el Arquitecto en este navegador. No escribe en
// ninguna cuenta de alumno: lo único que escribe es "copiar a TEST", y solo en
// la cuenta TEST (para la prueba de punta a punta).
export default async function ArquitectoPruebaPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (me?.role !== 'admin') redirect('/dashboard')

  const testIds = await getTestUserIds(supabase)
  const [{ data: perfiles }, { data: aulas }, { data: proyectos }] = await Promise.all([
    supabase.from('profiles').select('id, username, role, aula_id'),
    supabase.from('aulas').select('id, nombre, turno'),
    supabase.from('area_proyectos').select('user_id, alias, publicado, publicado_snapshot'),
  ])
  const aulaDe = new Map((aulas ?? []).map((a: { id: string; nombre: string; turno: string }) => [a.id, `${a.nombre} · ${a.turno}`]))
  const turnoDe = new Map((aulas ?? []).map((a: { id: string; turno: string }) => [a.id, a.turno]))
  const proyectoDe = new Map((proyectos ?? []).map((p: { user_id: string }) => [p.user_id, p as { user_id: string; alias: string | null; publicado: boolean | null; publicado_snapshot: FotoPublicada | null }]))
  const alumnos = (perfiles ?? []).filter((p: { role: string; id: string }) => p.role !== 'admin' && !testIds.has(p.id)) as { id: string; username: string; aula_id: string | null }[]

  const mazos: MazoPrueba[] = []
  const sinMazo: SinMazo[] = []
  for (const a of alumnos) {
    const p = proyectoDe.get(a.id)
    const aula = a.aula_id ? aulaDe.get(a.aula_id) ?? 'sin aula' : 'sin aula'
    if (p?.publicado && p.publicado_snapshot) {
      mazos.push({
        key: a.id, alias: String(p.publicado_snapshot.alias || p.alias || '').trim() || 'Sin alias', aula, foto: p.publicado_snapshot,
        alumno: { userId: a.id, username: a.username, alias: String(p.publicado_snapshot.alias || p.alias || '').trim(), aulaId: a.aula_id, turno: a.aula_id ? turnoDe.get(a.aula_id) ?? null : null },
      })
    } else {
      // Página privada del docente: si no puso alias todavía, se muestra el usuario para poder ubicarlo.
      sinMazo.push({
        key: a.id, alias: String(p?.alias ?? '').trim() || `(${a.username})`, aula, proyecto: !!p,
        alumno: { userId: a.id, username: a.username, alias: String(p?.alias ?? '').trim(), aulaId: a.aula_id, turno: a.aula_id ? turnoDe.get(a.aula_id) ?? null : null },
      })
    }
  }
  mazos.sort((x, y) => x.aula.localeCompare(y.aula) || x.alias.localeCompare(y.alias))
  sinMazo.sort((x, y) => x.aula.localeCompare(y.aula) || x.alias.localeCompare(y.alias))
  return <PruebaArquitecto mazos={mazos} sinMazo={sinMazo} testId={Array.from(testIds)[0] ?? null} />
}
