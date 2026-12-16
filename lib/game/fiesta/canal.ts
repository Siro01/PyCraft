// Cómo se hablan la pantalla del docente y las PCs de los chicos en la Fiesta.
//
// En el aula: Supabase Realtime (Broadcast) sobre el mismo canal privado del
// aula que usa el aviso del Pistolero (`raid-aula-<aula>`, ya habilitado por la
// migración 014), con otro nombre de evento ('fiesta'): no hace falta ninguna
// tabla ni migración nueva. Solo entra gente de esa aula y el docente.
//
// En /dev/fiesta (sin cuenta): BroadcastChannel del navegador, así se prueba
// con una pestaña de docente y varias de alumnos en la misma PC.

import type { AvatarDatos } from '@/lib/game/avatar/avatar'
import type { FotoFiesta } from './juego'

export type MensajeFiesta =
  /** Docente → todos: cómo está la partida (se repite cada pocos segundos). */
  | { t: 'foto'; foto: FotoFiesta }
  /** Docente → todos: «¿quién está?» (al abrir o recargar la pantalla del docente). */
  | { t: 'quien' }
  /** Docente → todos: la fiesta terminó o se cerró. */
  | { t: 'cerrar'; partida: string }
  /** Alumno → docente: entrar (o volver a entrar) con su apodo y su avatar. */
  | { t: 'hola'; uid: string; apodo: string; avatar: AvatarDatos | null }
  /** Alumno → docente: su respuesta. */
  | { t: 'resp'; uid: string; partida: string; idx: number; op: number }

export interface CanalFiesta {
  enviar: (m: MensajeFiesta) => void
  cerrar: () => void
}

export const EVENTO_FIESTA = 'fiesta'
export const temaAula = (aulaId: string) => `raid-aula-${aulaId}`

/** Canal real del aula. */
export async function abrirCanalAula(aulaId: string, onMsg: (m: MensajeFiesta) => void, onListo?: () => void): Promise<CanalFiesta> {
  const { createClient } = await import('@/lib/supabase/client')
  const supabase = createClient()
  const ch = supabase.channel(temaAula(aulaId), { config: { private: true, broadcast: { self: false } } })
  ch.on('broadcast', { event: EVENTO_FIESTA }, ({ payload }) => onMsg(payload as MensajeFiesta))
    .subscribe((status) => { if (status === 'SUBSCRIBED') onListo?.() })
  return {
    enviar: (m) => { void ch.send({ type: 'broadcast', event: EVENTO_FIESTA, payload: m }) },
    cerrar: () => { void supabase.removeChannel(ch) },
  }
}

/** Canal de prueba entre pestañas del mismo navegador (/dev/fiesta). */
export function abrirCanalLocal(onMsg: (m: MensajeFiesta) => void, onListo?: () => void): CanalFiesta {
  const bc = new BroadcastChannel('pysql-fiesta-dev')
  bc.onmessage = (e) => onMsg(e.data as MensajeFiesta)
  setTimeout(() => onListo?.(), 0)
  return {
    enviar: (m) => bc.postMessage(m),
    cerrar: () => bc.close(),
  }
}
