import type { SupabaseClient } from '@supabase/supabase-js'
import { TODAS_LAS_HERRAMIENTAS, sanearHerramientas, type HerramientaAvatar } from './avatar'

// ─── ¿Puede dibujar su avatar, y con qué? ───────────────────────────────────
// El docente lo abre por aula (aulas.avatar_habilitado) y elige qué
// herramientas se ven (aulas.avatar_herramientas), migración 021. Sin la
// migración o sin aula: cerrado. El docente entra siempre, con todo.

export interface AccesoAvatar {
  abierto: boolean
  herramientas: Set<HerramientaAvatar>
}

export const ACCESO_TOTAL = (): AccesoAvatar => ({ abierto: true, herramientas: new Set(TODAS_LAS_HERRAMIENTAS) })
export const ACCESO_CERRADO = (): AccesoAvatar => ({ abierto: false, herramientas: sanearHerramientas([]) })

export const MENSAJE_AVATAR_CERRADO = 'Tu docente todavía no abrió Mi Avatar para tu aula. ¡Ya falta poco!'

interface AulaAvatar { avatar_habilitado?: boolean | null; avatar_herramientas?: string[] | null }

export function accesoDeAula(aula: AulaAvatar | null | undefined): AccesoAvatar {
  if (!aula || aula.avatar_habilitado !== true) return ACCESO_CERRADO()
  return { abierto: true, herramientas: sanearHerramientas(aula.avatar_herramientas) }
}

export async function accesoAvatar(
  supabase: SupabaseClient,
  user: { isAdmin: boolean; aulaId: string | null },
): Promise<AccesoAvatar> {
  if (user.isAdmin) return ACCESO_TOTAL()
  if (!user.aulaId) return ACCESO_CERRADO()
  const { data } = await supabase.from('aulas').select('*').eq('id', user.aulaId).maybeSingle()
  return accesoDeAula(data as AulaAvatar | null)
}
