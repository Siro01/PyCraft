'use client'

import { useEffect, useMemo, useState } from 'react'
import { isLocalMode } from '@/lib/local-mode'
import { TODAS_LAS_HERRAMIENTAS, type AvatarDatos } from '@/lib/game/avatar/avatar'
import { accesoAvatar } from '@/lib/game/avatar/acceso'
import { EVENTO_AVATAR, avataresDe, cargarMiAvatar, miAvatarLocal } from '@/lib/game/avatar/store'

// ─── El avatar propio (Header) ──────────────────────────────────────────────
// Se pinta al toque con el borrador de esta PC y después se confirma con la
// cuenta. Una sola consulta por carga de página (se comparte entre montajes).

type Propio = { avatar: AvatarDatos | null; abierto: boolean; herramientas: string[] }
let propio: Promise<Propio> | null = null

async function buscarPropio(): Promise<Propio> {
  if (isLocalMode()) return { avatar: await miAvatarLocal(), abierto: true, herramientas: TODAS_LAS_HERRAMIENTAS }
  const { createClient } = await import('@/lib/supabase/client')
  const sb = createClient()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { avatar: await miAvatarLocal(), abierto: false, herramientas: [] }
  const [{ avatar }, perfil] = await Promise.all([
    cargarMiAvatar(),
    sb.from('profiles').select('role, aula_id').eq('id', user.id).maybeSingle(),
  ])
  const p = perfil.data as { role?: string; aula_id?: string | null } | null
  const acceso = await accesoAvatar(sb, { isAdmin: p?.role === 'admin', aulaId: p?.aula_id ?? null })
  return { avatar, abierto: acceso.abierto, herramientas: acceso.abierto ? [...acceso.herramientas] : [] }
}

export function useMiAvatar(activo = true): Propio {
  const [avatar, setAvatar] = useState<AvatarDatos | null>(null)
  const [abierto, setAbierto] = useState(false)
  const [herramientas, setHerramientas] = useState<string[]>([])
  useEffect(() => {
    if (!activo) return
    let vivo = true
    miAvatarLocal().then((a) => { if (vivo) setAvatar((prev) => prev ?? a) })
    propio ??= buscarPropio().catch(() => { propio = null; return { avatar: null, abierto: false, herramientas: [] } })
    propio.then((r) => { if (!vivo) return; if (r.avatar) setAvatar(r.avatar); setAbierto(r.abierto); setHerramientas(r.herramientas) })
    const alCambiar = (e: Event) => {
      const a = (e as CustomEvent<AvatarDatos>).detail
      setAvatar(a)
      propio = null
    }
    window.addEventListener(EVENTO_AVATAR, alCambiar)
    return () => { vivo = false; window.removeEventListener(EVENTO_AVATAR, alCambiar) }
  }, [activo])
  return { avatar, abierto, herramientas }
}

// ─── Los avatares de otros (arena, raids) ───────────────────────────────────

export function useAvatares(ids: (string | null | undefined)[]): Map<string, AvatarDatos> {
  const clave = useMemo(() => [...new Set(ids.filter((x): x is string => !!x))].sort().join(','), [ids])
  const [mapa, setMapa] = useState<Map<string, AvatarDatos>>(new Map())
  useEffect(() => {
    if (!clave || isLocalMode()) return
    let vivo = true
    avataresDe(clave.split(',')).then((m) => { if (vivo) setMapa(m) })
    return () => { vivo = false }
  }, [clave])
  return mapa
}
