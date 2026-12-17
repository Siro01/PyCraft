// ─── El Arquitecto libre (/presentacion/arquitecto) ─────────────────────────
// Después de la muestra, cualquiera puede volver a pelear con el Arquitecto con
// el mazo de un alumno: sin cuenta y sin guardar nada. Los mazos salen de una
// foto, `public/arquitecto.json`, que el docente exporta desde
// /admin/presentacion y sube con el deploy (como presentacion.json).
// Solo el alias del alumno: es una página pública. Puro, se prueba en
// tests/cartas/arquitecto-libre.test.ts.

import type { FotoPublicada } from './area-store'
import { mazoPublicado } from './arquitecto'
import { sanearDisenos } from './paleta'

export type TurnoLibre = 'mañana' | 'tarde'
export const TURNOS_LIBRE: TurnoLibre[] = ['mañana', 'tarde']

export interface MazoLibre { key: string; turno: TurnoLibre; alias: string; titulo: string; foto: FotoPublicada }

export interface ArchivoArquitecto {
  version: 1
  generado: string
  mazos: { turno: TurnoLibre; alias: string; titulo: string; foto: FotoPublicada }[]
}

/** Un proyecto publicado, como lo lee el panel. */
export interface ProyectoPublicado { userId: string; turno: string | null; alias: string | null; foto: FotoPublicada | null }

const aliasDe = (foto: FotoPublicada, alias: string | null) => String(foto.alias || alias || '').trim() || 'Sin alias'

/** Arma el archivo: solo los mazos de mañana y tarde que pueden pelear. */
export function armarArchivoArquitecto(proyectos: ProyectoPublicado[], generado: string): ArchivoArquitecto {
  const mazos: ArchivoArquitecto['mazos'] = []
  for (const p of proyectos) {
    if (!p.foto || (p.turno !== 'mañana' && p.turno !== 'tarde')) continue
    if (!mazoPublicado(p.foto)) continue
    const alias = aliasDe(p.foto, p.alias)
    mazos.push({ turno: p.turno, alias, titulo: p.foto.titulo || '', foto: { ...p.foto, alias } })
  }
  mazos.sort((a, b) => a.turno.localeCompare(b.turno) || a.alias.localeCompare(b.alias))
  return { version: 1, generado, mazos }
}

/** Lee el archivo: deja afuera lo que no pueda pelear. Por turno y por alias. */
export function leerArchivoArquitecto(json: unknown): Record<TurnoLibre, MazoLibre[]> {
  const out: Record<TurnoLibre, MazoLibre[]> = { 'mañana': [], 'tarde': [] }
  const o = json as Partial<ArchivoArquitecto> | null
  if (!o || o.version !== 1 || !Array.isArray(o.mazos)) return out
  o.mazos.forEach((m, i) => {
    if (!m || !TURNOS_LIBRE.includes(m.turno) || !m.foto) return
    const foto = { ...m.foto, disenos: sanearDisenos(m.foto.disenos) }
    if (!mazoPublicado(foto)) return
    const alias = aliasDe(foto, m.alias)
    out[m.turno].push({ key: `${m.turno}-${i}`, turno: m.turno, alias, titulo: m.titulo || foto.titulo || '', foto })
  })
  for (const t of TURNOS_LIBRE) out[t].sort((a, b) => a.alias.localeCompare(b.alias))
  return out
}
