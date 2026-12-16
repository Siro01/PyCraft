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
  /** Alumno → docente: su respuesta (ms = lo que tardó según su PC; sirve si llega tarde por un corte). */
  | { t: 'resp'; uid: string; partida: string; idx: number; op: number; ms?: number }
  /** Alumno → docente: «sigo acá» (cada pocos segundos; así el docente ve quién se quedó sin internet). */
  | { t: 'ping'; uid: string }

export interface CanalFiesta {
  enviar: (m: MensajeFiesta) => void
  /** Tira la conexión y la arma de nuevo (después de un corte de internet). */
  reabrir: () => void
  cerrar: () => void
}

export const EVENTO_FIESTA = 'fiesta'
export const temaAula = (aulaId: string) => `raid-aula-${aulaId}`

/** Canal real del aula. */
export async function abrirCanalAula(aulaId: string, onMsg: (m: MensajeFiesta) => void, onListo?: () => void): Promise<CanalFiesta> {
  const { createClient } = await import('@/lib/supabase/client')
  const supabase = createClient()
  let cerrado = false
  let reabriendo = false
  let reintento: ReturnType<typeof setTimeout> | null = null
  const armar = () => {
    const c = supabase.channel(temaAula(aulaId), { config: { private: true, broadcast: { self: false } } })
    c.on('broadcast', { event: EVENTO_FIESTA }, ({ payload }) => onMsg(payload as MensajeFiesta))
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') onListo?.()
        // Si el canal se cayó del todo (y no lo cerramos nosotros), se arma de nuevo.
        else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') && !cerrado && !reabriendo && c === ch) programar(3000)
      })
    return c
  }
  let ch = armar()
  const reabrir = () => {
    if (cerrado || reabriendo) return
    if (reintento) { clearTimeout(reintento); reintento = null }
    // Supabase devuelve el mismo canal si el tema ya existe: primero se saca el viejo.
    reabriendo = true
    const viejo = ch
    void supabase.removeChannel(viejo).catch(() => {}).finally(() => { reabriendo = false; if (!cerrado) ch = armar() })
  }
  const programar = (ms: number) => { if (!reintento) reintento = setTimeout(() => { reintento = null; reabrir() }, ms) }
  return {
    enviar: (m) => {
      // Una foto vieja que queda en cola llega tarde y de golpe (parpadeos en las PCs):
      // si el canal no está listo no se manda; el latido manda una nueva enseguida.
      if (m.t === 'foto' && ch.state !== 'joined') return
      void ch.send({ type: 'broadcast', event: EVENTO_FIESTA, payload: m }).catch(() => { /* sin internet: se reintenta solo */ })
    },
    reabrir,
    cerrar: () => { cerrado = true; if (reintento) clearTimeout(reintento); void supabase.removeChannel(ch) },
  }
}

/** Canal de prueba entre pestañas del mismo navegador (/dev/fiesta). */
export function abrirCanalLocal(onMsg: (m: MensajeFiesta) => void, onListo?: () => void): CanalFiesta {
  const bc = new BroadcastChannel('pysql-fiesta-dev')
  bc.onmessage = (e) => onMsg(e.data as MensajeFiesta)
  setTimeout(() => onListo?.(), 0)
  return {
    enviar: (m) => bc.postMessage(m),
    reabrir: () => setTimeout(() => onListo?.(), 0),
    cerrar: () => bc.close(),
  }
}
