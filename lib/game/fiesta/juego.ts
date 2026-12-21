// La partida de la Fiesta (lógica pura, sin pantallas ni red).
//
// La pantalla del docente es la dueña de la partida: guarda este estado,
// recibe las respuestas de los chicos y manda una «foto» pública cada vez que
// algo cambia (ver canal.ts). Así no hace falta ninguna tabla nueva en la base.
//
// Puntaje (como los kahoots): una correcta vale entre 500 y 1000 según lo
// rápido que llegó, más un plus por racha. Una incorrecta o sin contestar no
// resta nada: el error es parte del juego, nunca pérdida.

import type { AvatarDatos } from '@/lib/game/avatar/avatar'
import { mezclarOpciones, publica, type Pregunta, type PreguntaPublica } from './preguntas'

export type FaseFiesta = 'sala' | 'pregunta' | 'revelar' | 'marcador' | 'podio'

export const PUNTOS_MAX = 1000
export const PUNTOS_MIN = 500
export const PLUS_RACHA = 100
export const RACHA_TOPE = 3
/** Margen para respuestas que salieron a tiempo pero llegaron justo después. */
export const MARGEN_MS = 1500
export const APODO_MAX = 14
/** Cuántos se ven en el podio del proyector (el resto ve su puesto en su PC). */
export const PODIO_VISIBLE = 5
/** Sin noticias de una PC en este tiempo = se le cortó internet. */
export const SIN_SENAL_MS = 7000

export interface Jugador {
  uid: string
  apodo: string
  avatar: AvatarDatos | null
  puntos: number
  racha: number
  /** Resultado de la última pregunta revelada (cortado = se quedó sin internet y no contestó: no pierde la racha). */
  ultima: { idx: number; ok: boolean; gano: number; cortado?: boolean } | null
}

export interface Partida {
  id: string
  preguntas: Pregunta[]
  fase: FaseFiesta
  idx: number
  /** Cuándo arrancó la pregunta actual (ms, reloj del docente). */
  inicio: number
  /** Respuestas de la pregunta actual: uid → opción y ms que tardó. */
  respuestas: Record<string, { op: number; ms: number }>
  jugadores: Record<string, Jugador>
  echados: string[]
}

export function nuevaPartida(id: string, preguntas: Pregunta[]): Partida {
  return { id, preguntas: preguntas.map(mezclarOpciones), fase: 'sala', idx: 0, inicio: 0, respuestas: {}, jugadores: {}, echados: [] }
}

/** Apodo prolijo: sin espacios de más, corto, y nunca vacío. */
export function limpiarApodo(raw: string): string {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, APODO_MAX)
  return s || 'Sin apodo'
}

export function unir(p: Partida, uid: string, apodo: string, avatar: AvatarDatos | null): Partida {
  if (!uid || p.echados.includes(uid)) return p
  const ya = p.jugadores[uid]
  const j: Jugador = ya
    ? { ...ya, apodo: limpiarApodo(apodo), avatar: avatar ?? ya.avatar }
    : { uid, apodo: limpiarApodo(apodo), avatar, puntos: 0, racha: 0, ultima: null }
  return { ...p, jugadores: { ...p.jugadores, [uid]: j } }
}

/** El docente saca a alguien (un apodo feo, una PC repetida). Puede volver a entrar solo si se lo perdona. */
export function echar(p: Partida, uid: string): Partida {
  const { [uid]: _fuera, ...resto } = p.jugadores
  const { [uid]: _r, ...respuestas } = p.respuestas
  return { ...p, jugadores: resto, respuestas, echados: [...new Set([...p.echados, uid])] }
}

export const preguntaActual = (p: Partida): Pregunta | null => p.preguntas[p.idx] ?? null

export function empezarPregunta(p: Partida, ahora: number): Partida {
  if (!preguntaActual(p)) return { ...p, fase: 'podio' }
  return { ...p, fase: 'pregunta', inicio: ahora, respuestas: {} }
}

export function limiteMs(p: Partida): number {
  return (preguntaActual(p)?.segundos ?? 20) * 1000
}

export function restanteMs(p: Partida, ahora: number): number {
  if (p.fase !== 'pregunta') return 0
  return Math.max(0, p.inicio + limiteMs(p) - ahora)
}

/**
 * Una respuesta: solo vale una por pregunta, en la pregunta que corre y a tiempo.
 * `msAlumno` es lo que tardó según su PC: si se le cortó internet, la respuesta
 * llega tarde pero vale igual si la eligió a tiempo. Como ese tiempo lo dice la
 * PC del chico, una respuesta demorada cuenta como mínimo la mitad del tiempo
 * (vale hasta 750): no pierde, pero tampoco gana de más.
 */
export function responder(p: Partida, uid: string, idx: number, op: number, ahora: number, msAlumno?: number): Partida {
  if (p.fase !== 'pregunta' || idx !== p.idx || !p.jugadores[uid] || p.respuestas[uid]) return p
  const q = preguntaActual(p)
  if (!q || !Number.isInteger(op) || op < 0 || op >= q.opciones.length) return p
  const limite = limiteMs(p)
  const llego = Math.max(0, ahora - p.inicio)
  const suyo = typeof msAlumno === 'number' && Number.isFinite(msAlumno) ? Math.max(0, msAlumno) : null
  // A tiempo: llegó dentro del margen, o la eligió a tiempo en su PC.
  if (llego > limite + MARGEN_MS && (suyo === null || suyo > limite)) return p
  // Si su PC dice que eligió antes de lo que tardó en llegar (internet lento o cortado), se le cree
  // hasta la mitad del tiempo; más rápido que eso, solo lo que vio el docente.
  const ms = suyo === null ? llego : Math.min(llego, Math.max(suyo, Math.min(llego, limite / 2)))
  return { ...p, respuestas: { ...p.respuestas, [uid]: { op, ms: Math.min(ms, limite) } } }
}

/**
 * Contestaron todos: la pregunta se revela antes de tiempo. Si a alguien se le
 * cortó internet, no se adelanta: se espera al reloj, así tiene tiempo de volver
 * y su respuesta llega.
 */
export function todosRespondieron(p: Partida): boolean {
  const ids = Object.keys(p.jugadores)
  return ids.length > 0 && ids.every((id) => p.respuestas[id])
}

/** Puntos de una correcta según cuánto tardó (rápido = 1000, al límite = 500). */
export function puntosPorTiempo(ms: number, limite: number): number {
  const t = Math.min(1, Math.max(0, ms / Math.max(1, limite)))
  return Math.round(PUNTOS_MAX - (PUNTOS_MAX - PUNTOS_MIN) * t)
}

export const plusRacha = (racha: number) => PLUS_RACHA * Math.min(RACHA_TOPE, Math.max(0, racha - 1))

export function esCorrecta(q: Pregunta, op: number): boolean {
  return q.correcta === 'todas' ? op >= 0 && op < q.opciones.length : op === q.correcta
}

/**
 * Cierra la pregunta: reparte los puntos y pasa a mostrar la respuesta.
 * `cortados`: los que se quedaron sin internet durante la pregunta; si no
 * llegaron a contestar, no pierden la racha (se les corta, no se equivocaron).
 */
export function revelar(p: Partida, cortados: ReadonlySet<string> = new Set()): Partida {
  const q = preguntaActual(p)
  if (!q || p.fase !== 'pregunta') return p
  const limite = q.segundos * 1000
  const jugadores: Record<string, Jugador> = {}
  for (const j of Object.values(p.jugadores)) {
    const r = p.respuestas[j.uid]
    if (!r && cortados.has(j.uid)) {
      jugadores[j.uid] = { ...j, ultima: { idx: p.idx, ok: false, gano: 0, cortado: true } }
      continue
    }
    const ok = !!r && esCorrecta(q, r.op)
    const racha = ok ? j.racha + 1 : 0
    const gano = ok ? (q.correcta === 'todas' ? PUNTOS_MAX : puntosPorTiempo(r.ms, limite) + plusRacha(racha)) : 0
    jugadores[j.uid] = { ...j, puntos: j.puntos + gano, racha, ultima: { idx: p.idx, ok, gano } }
  }
  return { ...p, fase: 'revelar', jugadores }
}

/** Cuántos eligieron cada opción. */
export function conteo(p: Partida): number[] {
  const q = preguntaActual(p)
  const c = (q?.opciones ?? []).map(() => 0)
  for (const r of Object.values(p.respuestas)) if (r.op < c.length) c[r.op]++
  return c
}

export const verMarcador = (p: Partida): Partida => (p.fase === 'revelar' ? { ...p, fase: 'marcador' } : p)

/** Después del marcador: la próxima pregunta o, si no quedan, el podio final. */
export function siguiente(p: Partida, ahora: number): Partida {
  const n = { ...p, idx: p.idx + 1 }
  return n.idx >= p.preguntas.length ? { ...n, idx: p.preguntas.length - 1, fase: 'podio' } : empezarPregunta(n, ahora)
}

export interface Puesto {
  uid: string
  apodo: string
  avatar: AvatarDatos | null
  puntos: number
  /** Empatados comparten puesto (1, 1, 3…). */
  puesto: number
}

export function ranking(p: Partida): Puesto[] {
  const lista = Object.values(p.jugadores)
    .map((j) => ({ uid: j.uid, apodo: j.apodo, avatar: j.avatar, puntos: j.puntos, puesto: 0 }))
    .sort((a, b) => b.puntos - a.puntos || a.apodo.localeCompare(b.apodo, 'es'))
  lista.forEach((j, i) => { j.puesto = i > 0 && lista[i - 1].puntos === j.puntos ? lista[i - 1].puesto : i + 1 })
  return lista
}

// ── La foto pública que viaja a las PCs de los chicos ─────────────────────────

/** Por jugador: [puntos, puesto, última (-2 se cortó · -1 nada · 0 mal · 1 bien), ganó en la última, ¿ya contestó esta?]. */
export type FilaJugador = [number, number, -2 | -1 | 0 | 1, number, 0 | 1]

export interface FotoFiesta {
  partida: string
  /** Número de foto (crece siempre): las PCs descartan las viejas que llegan tarde o de golpe. */
  seq: number
  /** Cuándo la mandó el docente (su reloj): sirve para saber si llegó demorada. */
  enviada: number
  fase: FaseFiesta
  idx: number
  total: number
  pregunta: PreguntaPublica | null
  restanteMs: number
  /** Solo al revelar (y después): la correcta y cuántos eligieron cada una. */
  correcta: number | 'todas' | null
  conteo: number[] | null
  /** Lo que dice Rodolfo al revelar. */
  dice: string | null
  jugadores: number
  respondieron: number
  tabla: Record<string, FilaJugador>
  echados: string[]
}

export function foto(p: Partida, ahora: number, seq = ahora): FotoFiesta {
  const q = preguntaActual(p)
  const abierta = p.fase !== 'sala' && p.fase !== 'pregunta'
  const puestos = new Map(ranking(p).map((r) => [r.uid, r.puesto]))
  const tabla: Record<string, FilaJugador> = {}
  for (const j of Object.values(p.jugadores)) {
    const ult = j.ultima && j.ultima.idx === p.idx && abierta ? j.ultima : null
    tabla[j.uid] = [j.puntos, puestos.get(j.uid) ?? 0, ult ? (ult.cortado ? -2 : ult.ok ? 1 : 0) : -1, ult?.gano ?? 0, p.respuestas[j.uid] ? 1 : 0]
  }
  return {
    partida: p.id,
    seq,
    enviada: ahora,
    fase: p.fase,
    idx: p.idx,
    total: p.preguntas.length,
    pregunta: p.fase === 'sala' || !q ? null : publica(q),
    restanteMs: restanteMs(p, ahora),
    correcta: abierta && q ? q.correcta : null,
    conteo: abierta ? conteo(p) : null,
    dice: abierta && q ? q.dice : null,
    jugadores: Object.keys(p.jugadores).length,
    respondieron: Object.keys(p.respuestas).length,
    tabla,
    echados: p.echados,
  }
}
