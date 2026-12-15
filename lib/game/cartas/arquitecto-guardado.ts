'use client'

// ─── El Arquitecto con cartas: guardado del progreso ────────────────────────
// La victoria nunca se pierde por la red: se anota primero en este navegador
// y se sube cuando se puede (al volver la conexión, o en la próxima página que
// se abra: CloudSyncBoot). Módulo liviano: lo carga cualquier página.

import { ARQ, CLAVE_VICTORIA_PENDIENTE, claveDerrotas, claveGolpe1, type VictoriaPendiente } from './arquitecto'

// ─── Este navegador ──────────────────────────────────────────────────────────

function leer<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function escribir(k: string, v: unknown): void {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* sin espacio: seguimos */ }
}

export const golpe1Local = (battleId: string) => leer<boolean>(claveGolpe1(battleId), false)
export const derrotasLocal = (battleId: string) => leer<number>(claveDerrotas(battleId), 0)
export const guardarDerrotas = (battleId: string, n: number) => escribir(claveDerrotas(battleId), n)

const pendientes = () => leer<VictoriaPendiente[]>(CLAVE_VICTORIA_PENDIENTE, [])
export const victoriaPendiente = (battleId: string) => pendientes().some((p) => p.battleId === battleId)

// ─── La cuenta ───────────────────────────────────────────────────────────────

/** Golpe 1 hecho: al toque en este navegador, y en la cuenta (attack_records + vida). */
export async function guardarGolpe1(p: { battleId: string; userId: string; code: string; hp: number; attacksCount: number }): Promise<boolean> {
  escribir(claveGolpe1(p.battleId), true)
  try {
    const { createClient } = await import('@/lib/supabase/client')
    const sb = createClient()
    const a = await sb.from('attack_records').insert({
      battle_id: p.battleId, user_id: p.userId, challenge_id: ARQ.idGolpe1,
      submitted_code: p.code, is_correct: true, damage_dealt: 0,
    })
    const b = await sb.from('battle_records').update({ hp_current: p.hp, attacks_count: p.attacksCount }).eq('id', p.battleId)
    return !a.error && !b.error
  } catch {
    return false
  }
}

/** Sube una victoria. true solo si la cuenta de verdad quedó con el jefe derrotado. */
async function subirVictoria(v: VictoriaPendiente): Promise<boolean> {
  try {
    const { createClient } = await import('@/lib/supabase/client')
    const sb = createClient()
    const { data, error } = await sb.from('battle_records')
      .update({ hp_current: 0, is_completed: true, completed_at: v.at, attacks_count: v.attacksCount })
      .eq('id', v.battleId)
      .select('id')
    if (error || !data || data.length === 0) return false
    await sb.from('attack_records').insert({
      battle_id: v.battleId, user_id: v.userId, challenge_id: ARQ.idDuelo,
      submitted_code: '# duelo de cartas ganado', is_correct: true, damage_dealt: 0,
    })
    return true
  } catch {
    return false
  }
}

/** Victoria: primero queda anotada acá; después se sube. Si no se puede, sigue anotada. */
export async function registrarVictoria(v: VictoriaPendiente): Promise<boolean> {
  escribir(CLAVE_VICTORIA_PENDIENTE, [...pendientes().filter((p) => p.battleId !== v.battleId), v])
  const ok = await subirVictoria(v)
  if (ok) escribir(CLAVE_VICTORIA_PENDIENTE, pendientes().filter((p) => p.battleId !== v.battleId))
  return ok
}

let sincronizando = false
/** Sube las victorias que quedaron anotadas sin red. No hace nada si no hay. */
export async function sincronizarVictorias(): Promise<void> {
  if (sincronizando) return
  const lista = pendientes()
  if (lista.length === 0) return
  sincronizando = true
  try {
    for (const v of lista) {
      if (await subirVictoria(v)) escribir(CLAVE_VICTORIA_PENDIENTE, pendientes().filter((p) => p.battleId !== v.battleId))
    }
  } finally {
    sincronizando = false
  }
}
