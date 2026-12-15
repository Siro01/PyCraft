import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'
import BatallaPresentacion, { type AulaBatalla } from './BatallaPresentacion'

export const metadata: Metadata = { title: 'Batalla final · PyCraft BossRush' }
export const dynamic = 'force-dynamic'

// La batalla final de la presentación (solo el docente la abre, en el proyector):
// elegís el aula y el mazo publicado de un alumno, y el alumno pelea con el
// Arquitecto de fondo. No guarda nada en ninguna cuenta.
export default async function BatallaPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: me } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (me?.role !== 'admin') redirect('/dashboard')

  const [{ data: aulas }, { data: perfiles }, { data: proyectos }] = await Promise.all([
    supabase.from('aulas').select('id, nombre, turno').order('nombre'),
    supabase.from('profiles').select('id, aula_id'),
    supabase.from('area_proyectos').select('user_id, alias, publicado_snapshot').eq('publicado', true),
  ])
  const aulaDe = new Map((perfiles ?? []).map((p: { id: string; aula_id: string | null }) => [p.id, p.aula_id]))

  const grupos = new Map<string, AulaBatalla>()
  for (const a of (aulas ?? []) as { id: string; nombre: string; turno: string | null }[]) {
    grupos.set(a.id, { id: a.id, nombre: a.nombre, turno: a.turno ?? '', mazos: [] })
  }
  for (const p of (proyectos ?? []) as { user_id: string; alias: string | null; publicado_snapshot: FotoPublicada | null }[]) {
    if (!p.publicado_snapshot) continue
    const mio = p.user_id === user.id
    const aulaId = mio ? 'docente' : aulaDe.get(p.user_id)
    if (!aulaId) continue
    if (mio && !grupos.has('docente')) grupos.set('docente', { id: 'docente', nombre: 'Docente', turno: '', mazos: [] })
    const g = grupos.get(aulaId)
    if (!g) continue
    // Solo el alias: es una pantalla pública.
    const alias = String(p.publicado_snapshot.alias || p.alias || '').trim() || 'Sin alias'
    g.mazos.push({ key: p.user_id, alias: mio ? 'Mi mazo' : alias, titulo: p.publicado_snapshot.titulo || '', foto: p.publicado_snapshot })
  }
  const lista = [...grupos.values()].filter((g) => g.mazos.length > 0 || g.id !== 'docente')
  for (const g of lista) g.mazos.sort((a, b) => a.alias.localeCompare(b.alias))

  return <BatallaPresentacion aulas={lista} />
}
