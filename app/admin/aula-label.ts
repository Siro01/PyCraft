export interface AdminAula {
  id: string
  nombre: string
  turno: string
  created_at: string
  /** "08:00:00" (Postgres TIME) — null si el docente no cargó horario. */
  hora_inicio?: string | null
  hora_fin?: string | null
  /** La Arena abierta en esta aula (migración 013; sin la columna, abierta). */
  arena_enabled?: boolean | null
  /** AreaTrabajo (proyecto final) abierta para esta aula (migración 020; sin la columna, cerrada). */
  areatrabajo_habilitada?: boolean | null
  /** El Arquitecto con cartas (migración 024; sin la columna, con cartas). */
  arquitecto_cartas?: boolean | null
  /** Mi Avatar abierto para esta aula (migración 021; sin la columna, cerrado). */
  avatar_habilitado?: boolean | null
  /** Herramientas de Mi Avatar que ven (además de lápiz y goma). */
  avatar_herramientas?: string[] | null
}

const TURNO: Record<string, string> = { 'mañana': 'Mañana', 'tarde': 'Tarde', 'otro': 'Otro' }

export const hhmm = (t?: string | null) => (t ? t.slice(0, 5) : '')

export function aulaHorario(a: AdminAula): string {
  const i = hhmm(a.hora_inicio)
  const f = hhmm(a.hora_fin)
  return i && f ? `${i}–${f}` : i ? `desde ${i}` : ''
}

/** "PyCraft · Mañana · 08:00–11:00" */
export function aulaLabel(a: AdminAula): string {
  return [a.nombre, TURNO[a.turno] ?? a.turno, aulaHorario(a)].filter(Boolean).join(' · ')
}
