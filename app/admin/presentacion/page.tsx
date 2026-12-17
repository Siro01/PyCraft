import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getTestUserIds } from '@/lib/test-student/server'
import Header from '@/components/layout/Header'
import { calcularPresentacion, type AlumnoFila, type VictoriaFila, type ExtrasFila } from '@/lib/game/presentacion'
import { armarArchivoArquitecto } from '@/lib/game/cartas/arquitecto-libre'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'
import ExportarPresentacion from './ExportarPresentacion'

export const metadata = { title: 'Presentación · exportar' }
export const dynamic = 'force-dynamic'

// Arma la foto de números de la presentación del QR (solo lectura). Cuenta a los
// alumnos de las aulas de mañana y tarde; deja afuera TEST, docentes y las aulas
// de prueba.
export default async function PresentacionAdminPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: me } = await supabase.from('profiles').select('username, role').eq('id', user.id).single()
  if (me?.role !== 'admin') redirect('/dashboard')

  const testIds = await getTestUserIds(supabase)
  const [{ data: aulas }, { data: perfiles }, { data: batallas }, { data: extras }, { data: proyectos }] = await Promise.all([
    supabase.from('aulas').select('id, nombre, turno'),
    supabase.from('profiles').select('id, role, aula_id'),
    supabase.from('battle_records').select('user_id, boss_id, completed_at').eq('is_completed', true),
    supabase.from('game_extras').select('user_id, shop'),
    supabase.from('area_proyectos').select('user_id, alias, publicado_snapshot').eq('publicado', true),
  ])
  const prueba = /test|prueba/i
  const aulasValidas = ((aulas ?? []) as { id: string; nombre: string; turno: string }[])
    .filter((a) => (a.turno === 'mañana' || a.turno === 'tarde') && !prueba.test(a.nombre))
  const turnoDe = new Map(aulasValidas.map((a) => [a.id, a.turno]))
  const alumnos: AlumnoFila[] = ((perfiles ?? []) as { id: string; role: string; aula_id: string | null }[])
    .filter((p) => p.role !== 'admin' && !testIds.has(p.id) && p.aula_id && turnoDe.has(p.aula_id))
    .map((p) => ({ id: p.id, turno: turnoDe.get(p.aula_id!) ?? null }))

  // Los mazos publicados de los alumnos (solo alias), para /presentacion/arquitecto.
  const turnoAlumno = new Map(alumnos.map((a) => [a.id, a.turno]))
  const arquitecto = armarArchivoArquitecto(
    ((proyectos ?? []) as { user_id: string; alias: string | null; publicado_snapshot: FotoPublicada | null }[])
      .filter((p) => turnoAlumno.has(p.user_id))
      .map((p) => ({ userId: p.user_id, turno: turnoAlumno.get(p.user_id) ?? null, alias: p.alias, foto: p.publicado_snapshot })),
    new Date().toISOString(),
  )

  const datos = calcularPresentacion(alumnos, (batallas ?? []) as VictoriaFila[], (extras ?? []) as ExtrasFila[])

  return (
    <div className="min-h-screen flex flex-col desk-theme">
      <Header username={me?.username ?? 'docente'} role="admin" />
      <main className="flex-1 mx-auto w-full px-4 py-5" style={{ maxWidth: 820 }}>
        <ExportarPresentacion datos={datos} arquitecto={arquitecto} aulas={aulasValidas.map((a) => `${a.nombre} · ${a.turno}`)} />
      </main>
    </div>
  )
}
