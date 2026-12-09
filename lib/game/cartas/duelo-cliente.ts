// ─── Cómo habla la pantalla del duelo con "el servidor" ─────────────────────
// Con cuenta: /api/cartas-duelo. Sin cuenta (/dev/area-trabajo): un aula de
// mentira en memoria, con compañeros que son los mazos de la CPU, aceptan solos
// y eligen a los pocos segundos. Usa la MISMA lógica que el servidor
// (avanzar, problemaJugada, vistaDuelo), así que sirve para probarla.

import { MAZOS_CPU } from './cpu'
import { porPoder, type Lado } from './reglas'
import {
  DUELO, avanzar, ganadorSiSeRinde, problemaJugada, vistaDuelo,
  type AccionDuelo, type DueloRow, type Jugada, type LobbyDuelo, type MazoDuelo, type Stake,
} from './duelos'

export interface RespuestaAccion { ok?: boolean; id?: string; error?: string }

export interface TransporteDuelo {
  /** Sin internet de verdad (aula de mentira). */
  prueba: boolean
  lobby(opts?: { lista?: boolean; duelo?: string | null }): Promise<LobbyDuelo>
  accion(a: AccionDuelo): Promise<RespuestaAccion>
}

export const transporteVivo: TransporteDuelo = {
  prueba: false,
  async lobby(opts = {}) {
    const q = new URLSearchParams()
    if (opts.lista) q.set('lista', '1')
    if (opts.duelo) q.set('duelo', opts.duelo)
    const r = await fetch(`/api/cartas-duelo?${q}`, { cache: 'no-store' })
    const j = await r.json().catch(() => ({ error: 'Sin conexión.' }))
    if (!r.ok) throw new Error(j.error ?? 'Sin conexión.')
    return j as LobbyDuelo
  },
  async accion(a) {
    try {
      const r = await fetch('/api/cartas-duelo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) })
      return (await r.json().catch(() => ({ error: 'Sin conexión.' }))) as RespuestaAccion
    } catch {
      return { error: 'Sin conexión. Probá de nuevo.' }
    }
  },
}

// ─── El aula de mentira ──────────────────────────────────────────────────────

const ALIAS_PRUEBA: Record<string, string> = { novato: 'Mora (prueba)', tanque: 'Tincho (prueba)', jefe: 'Uma (prueba)' }

/** Cuánto tarda el compañero de mentira en elegir (ms). */
const PIENSA_MS = 2500

export function crearSandbox(miMazo: () => MazoDuelo | null): TransporteDuelo {
  const YO = 'yo'
  const rivales = MAZOS_CPU.map<{ id: string; mazo: MazoDuelo }>((m) => ({
    id: `cpu-${m.id}`,
    mazo: { alias: ALIAS_PRUEBA[m.id] ?? m.titulo, titulo: m.titulo, cartas: m.cartas, arte: m.arte, reverso: null, volteo: { estilo: 'giro', chispa: null, velocidad: 'normal' } },
  }))
  let row: (DueloRow & { creado: number }) | null = null
  let jugadas: Jugada[] = []
  const ahora = () => Date.now()

  /** El compañero de mentira: acepta a los 2 s y elige cada ronda después de pensar. */
  const simular = () => {
    if (!row) return
    if (row.status === 'pending' && ahora() - row.creado > 2000) {
      row = { ...row, status: 'active', started_at: new Date().toISOString() }
    }
    if (row.status !== 'active' || !row.mazo_a || !row.mazo_b || !row.started_at) return
    const inicio = Date.parse(row.started_at)
    let av = avanzar(row.mazo_a.cartas, row.mazo_b.cartas, jugadas, inicio, ahora())
    jugadas.push(...av.nuevas)
    if (!av.estado.ganador && !av.elegidas.b && av.limite && ahora() > av.limite - DUELO.rondaSeg * 1000 + PIENSA_MS) {
      const c = porPoder({ mano: av.estado.manoB, manoRival: av.estado.manoA, ronda: av.ronda + 1, rng: Math.random })
      jugadas.push({ ronda: av.ronda, lado: 'b', carta_id: c.id, auto: false, at: ahora() })
      av = avanzar(row.mazo_a.cartas, row.mazo_b.cartas, jugadas, inicio, ahora())
    }
    if (av.estado.ganador) row = { ...row, status: 'finished', ganador: av.estado.ganador, motivo: 'rondas' }
  }

  return {
    prueba: true,
    async lobby(opts = {}) {
      simular()
      const mio = miMazo()
      return {
        ahora: ahora(),
        bloqueo: mio ? null : 'Tu mazo todavía rompe reglas: arreglalo para entrar a un duelo.',
        maxStake: 10,
        rivales: opts.lista ? rivales.map((r) => ({ id: r.id, alias: r.mazo.alias, titulo: r.mazo.titulo })) : null,
        entrante: null,
        saliente: row?.status === 'pending'
          ? { id: row.id, alias: row.mazo_b!.alias, titulo: row.mazo_b!.titulo, stake: row.stake as Stake, vence: row.creado + DUELO.invitacionSeg * 1000 }
          : null,
        duelo: row && row.status !== 'pending' && (row.status === 'active' || row.id === opts.duelo) ? vistaDuelo(row, jugadas, YO, ahora()) : null,
      }
    },
    async accion(a) {
      simular()
      if (a.accion === 'retar') {
        const mio = miMazo()
        const r = rivales.find((x) => x.id === a.rival)
        if (!mio) return { error: 'Tu mazo todavía rompe reglas.' }
        if (!r) return { error: 'Ese compañero no está.' }
        if (row && (row.status === 'active' || row.status === 'pending')) return { error: 'Ya estás en un duelo.' }
        row = {
          id: `prueba-${ahora()}`, player_a: YO, player_b: r.id, stake: a.stake, status: 'pending', mazo_a: mio, mazo_b: r.mazo,
          seed: ahora(), started_at: null, ganador: null, motivo: null, creado: ahora(),
        }
        jugadas = []
        return { ok: true, id: row.id }
      }
      if (!row || row.id !== a.id) return { error: 'Ese duelo no existe.' }
      if (a.accion === 'cancelar') { row = { ...row, status: 'cancelled' }; return { ok: true } }
      if (a.accion === 'rendirse') {
        if (row.status !== 'active') return { error: 'El duelo ya terminó.' }
        row = { ...row, status: 'finished', ganador: ganadorSiSeRinde('a' as Lado), motivo: 'abandono' }
        return { ok: true }
      }
      if (a.accion === 'jugar') {
        if (row.status !== 'active' || !row.mazo_a || !row.mazo_b || !row.started_at) return { error: 'El duelo ya terminó.' }
        const av = avanzar(row.mazo_a.cartas, row.mazo_b.cartas, jugadas, Date.parse(row.started_at), ahora())
        jugadas.push(...av.nuevas)
        const problema = problemaJugada(av, 'a', a.carta)
        if (problema) return { error: problema }
        jugadas.push({ ronda: av.ronda, lado: 'a', carta_id: a.carta, auto: false, at: ahora() })
        simular()
        return { ok: true }
      }
      return { error: 'En la prueba no hay retos entrantes.' }
    },
  }
}
