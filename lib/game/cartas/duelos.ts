// ─── Duelos de mazos en vivo (entre alumnos del aula) ───────────────────────
// Puro (sin React ni Supabase): lo usan el servidor (app/api/cartas-duelo),
// el compañero de mentira de /dev/area-trabajo (duelo-sandbox.ts) y los tests.
//
// Cada uno pelea con su mazo PUBLICADO. Cada ronda los dos eligen en secreto;
// el servidor guarda las elecciones (cartas_duelo_jugadas) y la partida se
// reproduce siempre desde ellas con el motor de REGLAS. Si alguien no elige a
// tiempo, juega su carta más fuerte (porPoder). Plan: PLAN-DUELOS-Y-PRACTICA.md.

import { crearPartida, jugarRonda, porPoder, validarMazo, type Carta, type EstadoPartida, type Lado, type Resultado } from './reglas'
import type { ArteCarta, Volteo } from './paleta'
import type { FotoPublicada } from './area-store'

export const DUELO = {
  /** Para aceptar un reto. */
  invitacionSeg: 60,
  /** Antes de la primera ronda (para que los dos lleguen a ver la mesa). */
  inicioSeg: 5,
  /** Para elegir cada carta. */
  rondaSeg: 30,
  /** Entre rondas: lo que dura la animación del choque. */
  pausaSeg: 5,
  /** Retarse por diamantes: las mismas cantidades que la Arena PvP. */
  stakes: [5, 10] as const,
} as const

export type Stake = 0 | 5 | 10
export type EstadoDuelo = 'pending' | 'active' | 'finished' | 'declined' | 'cancelled' | 'expired'

/** Lo que hace falta de un mazo para pelear (y para dibujarlo). */
export interface MazoDuelo {
  alias: string
  titulo: string
  cartas: Carta[]
  arte: Record<string, ArteCarta>
  reverso: string | null
  volteo: Volteo
  gritos?: Record<string, string>
}

const VOLTEO_BASE: Volteo = { estilo: 'giro', chispa: null, velocidad: 'normal' }

/** Solo el alias (nunca el nombre ni el usuario): si no puso, "Sin alias". */
export const aliasPublico = (alias: unknown) => String(alias ?? '').trim().slice(0, 20) || 'Sin alias'

/** El mazo de una foto publicada, listo para el duelo (null si rompe las reglas). */
export function mazoDueloDesdeFoto(foto: FotoPublicada | null | undefined): MazoDuelo | null {
  if (!foto || !Array.isArray(foto.filas)) return null
  const v = validarMazo(foto.filas)
  if (!v.ok) return null
  return {
    alias: aliasPublico(foto.alias),
    titulo: String(foto.titulo || 'Sin título').slice(0, 60),
    cartas: v.cartas,
    arte: foto.disenos?.frente ?? {},
    reverso: foto.disenos?.reverso ?? null,
    volteo: foto.disenos?.volteo ?? VOLTEO_BASE,
    gritos: foto.gritos,
  }
}

// ─── Las rondas, reproducidas desde las elecciones ──────────────────────────

export interface Jugada {
  ronda: number
  lado: Lado
  carta_id: number
  /** true = no eligió a tiempo y jugó su carta más fuerte. */
  auto: boolean
  /** Cuándo se eligió (ms). */
  at: number
}

export interface Avance {
  estado: EstadoPartida
  /** La ronda que se está eligiendo (0 a 4), o la cantidad jugada si terminó. */
  ronda: number
  /** Hasta cuándo se puede elegir esta ronda (ms), o null si terminó. */
  limite: number | null
  /** Lo que ya eligió cada uno en la ronda en curso (secreto para el otro). */
  elegidas: Record<Lado, Jugada | null>
  /** Jugadas automáticas que se agregaron por tiempo (para guardarlas). */
  nuevas: Jugada[]
}

const autoDe = (mano: Carta[], ronda: number, manoRival: Carta[]) =>
  porPoder({ mano, manoRival, ronda: ronda + 1, rng: () => 0 })

/** Reproduce la partida desde las jugadas. Con `ahora`, completa por tiempo las rondas vencidas. */
export function avanzar(mazoA: Carta[], mazoB: Carta[], jugadas: Jugada[], inicio: number, ahora: number): Avance {
  let estado = crearPartida(mazoA, mazoB)
  const nuevas: Jugada[] = []
  let r = 0
  let empieza = inicio + DUELO.inicioSeg * 1000
  for (;;) {
    if (estado.ganador) return { estado, ronda: r, limite: null, elegidas: { a: null, b: null }, nuevas }
    const limite = empieza + DUELO.rondaSeg * 1000
    let ja = jugadas.find((j) => j.ronda === r && j.lado === 'a') ?? null
    let jb = jugadas.find((j) => j.ronda === r && j.lado === 'b') ?? null
    if (!(ja && jb) && ahora < limite) return { estado, ronda: r, limite, elegidas: { a: ja, b: jb }, nuevas }
    if (!ja) { ja = { ronda: r, lado: 'a', carta_id: autoDe(estado.manoA, r, estado.manoB).id, auto: true, at: limite }; nuevas.push(ja) }
    if (!jb) { jb = { ronda: r, lado: 'b', carta_id: autoDe(estado.manoB, r, estado.manoA).id, auto: true, at: limite }; nuevas.push(jb) }
    // Una carta que no está en la mano (no debería pasar) juega como si no hubiera elegido.
    const ca = estado.manoA.find((c) => c.id === ja!.carta_id) ?? autoDe(estado.manoA, r, estado.manoB)
    const cb = estado.manoB.find((c) => c.id === jb!.carta_id) ?? autoDe(estado.manoB, r, estado.manoA)
    estado = jugarRonda(estado, ca, cb)
    empieza = Math.max(ja.at, jb.at) + DUELO.pausaSeg * 1000
    r++
  }
}

/** ¿Puede este lado jugar esta carta ahora? Devuelve el motivo si no. */
export function problemaJugada(av: Avance, lado: Lado, cartaId: number): string | null {
  if (av.estado.ganador) return 'El duelo ya terminó.'
  if (av.elegidas[lado]) return 'Ya elegiste tu carta de esta ronda.'
  const mano = lado === 'a' ? av.estado.manoA : av.estado.manoB
  if (!mano.some((c) => c.id === cartaId)) return 'Esa carta no está en tu mano.'
  return null
}

// ─── Lo que ve cada uno (siempre "yo" contra "rival") ───────────────────────

export interface DueloRow {
  id: string
  player_a: string
  player_b: string
  stake: number
  status: EstadoDuelo
  mazo_a: MazoDuelo | null
  mazo_b: MazoDuelo | null
  seed: number
  started_at: string | null
  ganador: Resultado | null
  motivo: 'rondas' | 'abandono' | null
}

export interface VistaDuelo {
  id: string
  status: EstadoDuelo
  stake: Stake
  seed: number
  yo: MazoDuelo
  rival: MazoDuelo
  /** Rondas ya resueltas: la carta de cada uno. */
  rondas: { mia: number; suya: number }[]
  /** Mi carta de la ronda en curso (si ya elegí). */
  mia: number | null
  /** El rival ya eligió (no se dice cuál). */
  rivalListo: boolean
  /** Hasta cuándo se elige (ms, reloj del servidor) y la hora del servidor. */
  limite: number | null
  ahora: number
  resultado: 'gane' | 'perdi' | 'empate' | null
  motivo: 'rondas' | 'abandono' | null
}

const otro = (l: Lado): Lado => (l === 'a' ? 'b' : 'a')

/** La vista de un duelo activo o terminado para `yoId` (null si no juega o falta un mazo). */
export function vistaDuelo(row: DueloRow, jugadas: Jugada[], yoId: string, ahora: number): VistaDuelo | null {
  const yo: Lado | null = row.player_a === yoId ? 'a' : row.player_b === yoId ? 'b' : null
  if (!yo || !row.mazo_a || !row.mazo_b || !row.started_at) return null
  const av = avanzar(row.mazo_a.cartas, row.mazo_b.cartas, jugadas, Date.parse(row.started_at), ahora)
  const rival = otro(yo)
  const ganador = row.status === 'finished' ? row.ganador : av.estado.ganador
  return {
    id: row.id,
    status: row.status,
    stake: (row.stake === 5 || row.stake === 10 ? row.stake : 0) as Stake,
    seed: row.seed,
    yo: yo === 'a' ? row.mazo_a : row.mazo_b,
    rival: yo === 'a' ? row.mazo_b : row.mazo_a,
    rondas: av.estado.rondas.map((x) => (yo === 'a' ? { mia: x.cartaA.id, suya: x.cartaB.id } : { mia: x.cartaB.id, suya: x.cartaA.id })),
    mia: av.elegidas[yo]?.carta_id ?? null,
    rivalListo: !!av.elegidas[rival],
    limite: row.status === 'active' ? av.limite : null,
    ahora,
    resultado: !ganador ? null : ganador === 'empate' ? 'empate' : ganador === yo ? 'gane' : 'perdi',
    motivo: row.motivo,
  }
}

/** Quién gana si `lado` se rinde. */
export const ganadorSiSeRinde = (lado: Lado): Lado => otro(lado)

// ─── Lo que viaja entre el navegador y el servidor ──────────────────────────

export interface RivalLista {
  id: string
  alias: string
  titulo: string
}

export interface RetoVista {
  id: string
  /** El otro: alias y título de su mazo. */
  alias: string
  titulo: string
  stake: Stake
  /** Hasta cuándo se puede aceptar (ms, reloj del servidor). */
  vence: number
}

export interface LobbyDuelo {
  ahora: number
  /** null si puedo jugar; si no, por qué (sin mazo publicado, aula cerrada…). */
  bloqueo: string | null
  /** Los diamantes más altos por los que me puedo retar hoy (0 = solo amistoso). */
  maxStake: Stake
  /** Compañeros del aula con mazo publicado (solo si se pidió la lista). */
  rivales: RivalLista[] | null
  entrante: RetoVista | null
  saliente: RetoVista | null
  duelo: VistaDuelo | null
}

export type AccionDuelo =
  | { accion: 'retar'; rival: string; stake: Stake }
  | { accion: 'aceptar' | 'rechazar' | 'cancelar' | 'rendirse'; id: string }
  | { accion: 'jugar'; id: string; carta: number }
