'use client'

import { usuarioActual, type EstadoGuardado } from '@/lib/game/cartas/area-store'
import { AVATAR_VACIO, sanearAvatar, type AvatarDatos } from './avatar'

// ─── Dónde vive el avatar ───────────────────────────────────────────────────
// Igual que el proyecto de AreaTrabajo: siempre primero un borrador en este
// navegador y después la tabla `avatares` (migración 021). Si no hay red,
// queda el borrador y se sube en el próximo guardado. Al abrir gana el más nuevo.

export const EVENTO_AVATAR = 'pysql:avatar'

const clave = (uid: string | null) => `pysql:avatar:${uid ?? 'local'}`

function leer(uid: string | null): AvatarDatos {
  try {
    const raw = localStorage.getItem(clave(uid))
    return raw ? sanearAvatar(JSON.parse(raw)) : AVATAR_VACIO
  } catch {
    return AVATAR_VACIO
  }
}
function escribir(uid: string | null, a: AvatarDatos) {
  try { localStorage.setItem(clave(uid), JSON.stringify(a)) } catch { /* sin espacio: seguimos en memoria */ }
}

function avisar(a: AvatarDatos) {
  try { window.dispatchEvent(new CustomEvent(EVENTO_AVATAR, { detail: a })) } catch { /* nada */ }
}

const COLUMNAS = 'user_id, pixeles, cuadro2, animacion, updated_at'

async function subir(uid: string, a: AvatarDatos): Promise<EstadoGuardado> {
  try {
    const { createClient } = await import('@/lib/supabase/client')
    const { error } = await createClient().from('avatares').upsert({
      user_id: uid, pixeles: a.pixeles, cuadro2: a.cuadro2, animacion: a.animacion, updated_at: a.updated_at,
    })
    if (!error) cache.set(uid, { datos: a, t: Date.now() })
    return error ? 'local' : 'guardado'
  } catch {
    return 'local'
  }
}

/** Abre el avatar propio: borrador o cuenta, el más nuevo. */
export async function cargarMiAvatar(): Promise<{ avatar: AvatarDatos; estado: EstadoGuardado; uid: string | null }> {
  const uid = await usuarioActual()
  const local = leer(uid)
  if (!uid) return { avatar: local, estado: 'navegador', uid }
  try {
    const { createClient } = await import('@/lib/supabase/client')
    const { data, error } = await createClient().from('avatares').select(COLUMNAS).eq('user_id', uid).maybeSingle()
    if (error) return { avatar: local, estado: 'local', uid }
    if (!data) {
      if (local.updated_at > AVATAR_VACIO.updated_at) return { avatar: local, estado: await subir(uid, local), uid }
      return { avatar: local, estado: 'guardado', uid }
    }
    const nube = sanearAvatar(data)
    if (local.updated_at > nube.updated_at) return { avatar: local, estado: await subir(uid, local), uid }
    escribir(uid, nube)
    return { avatar: nube, estado: 'guardado', uid }
  } catch {
    return { avatar: local, estado: 'local', uid }
  }
}

/** Guarda: al toque en este navegador, y en la cuenta si se puede. */
export async function guardarMiAvatar(a: AvatarDatos): Promise<EstadoGuardado> {
  const uid = await usuarioActual()
  const conFecha = { ...a, updated_at: new Date().toISOString() }
  escribir(uid, conFecha)
  avisar(conFecha)
  if (!uid) return 'navegador'
  return subir(uid, conFecha)
}

/** El borrador de esta PC, sin esperar a la red (para pintar algo al toque). */
export async function miAvatarLocal(): Promise<AvatarDatos> {
  return leer(await usuarioActual())
}

// ─── Avatares de otros (arena, raids, panel) ────────────────────────────────
// Un pedido por tanda de ids y un ratito de memoria, para no pedir lo mismo
// en cada render. Los ocultos por el docente no llegan (los filtra la base).

const cache = new Map<string, { datos: AvatarDatos | null; t: number }>()
const VIGENCIA_MS = 60_000

export async function avataresDe(ids: string[]): Promise<Map<string, AvatarDatos>> {
  const ahora = Date.now()
  const faltan = [...new Set(ids)].filter((id) => {
    const c = cache.get(id)
    return !c || ahora - c.t > VIGENCIA_MS
  })
  if (faltan.length > 0) {
    try {
      const { createClient } = await import('@/lib/supabase/client')
      const { data, error } = await createClient().from('avatares').select(COLUMNAS).in('user_id', faltan)
      if (!error) {
        for (const id of faltan) cache.set(id, { datos: null, t: ahora })
        for (const row of (data ?? []) as { user_id: string }[]) cache.set(row.user_id, { datos: sanearAvatar(row), t: ahora })
      }
    } catch { /* sin red: se muestra sin avatar */ }
  }
  const out = new Map<string, AvatarDatos>()
  for (const id of ids) {
    const d = cache.get(id)?.datos
    if (d) out.set(id, d)
  }
  return out
}
