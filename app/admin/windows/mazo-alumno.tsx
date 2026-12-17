'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { sfx } from '@/lib/game/architect/sound'
import { activeEntries, type JournalEntry } from '@/lib/game/reino-store'
import { openReino } from '@/lib/game/reino-engine'
import { leerTablaCartas, type TablaCartas } from '@/lib/game/cartas/mazo'
import { validarMazo, filaDeCarta } from '@/lib/game/cartas/reglas'
import { DISENOS_VACIOS, ESTILOS_VOLTEO, sanearDisenos, type DisenosMazo } from '@/lib/game/cartas/paleta'
import type { AreaProyecto, Consulta, FotoPublicada } from '@/lib/game/cartas/area-store'
import { progresoAlumno, type Progreso } from '@/lib/game/cartas/torneo'
import { MAZOS_CPU } from '@/lib/game/cartas/cpu'
import CartaPixel from '@/components/game/area/CartaPixel'

// El mazo de un alumno visto por el docente: cómo se carga (proyecto + su
// tabla cartas del Mi Reino), en qué estado está (publicado, en desarrollo o
// sin empezar) y la vista de sus cartas, dibujos y código. La usan
// alumnos.exe (en la ficha) y areatrabajo.exe.

export interface AlumnoMazo { id: string; username: string }

export interface FilaProyecto extends Partial<AreaProyecto> {
  user_id: string
  publicado_snapshot?: FotoPublicada | null
  publicado_at?: string | null
}

export interface DatosAlumno {
  proyecto: FilaProyecto | null
  tabla: TablaCartas | null
  progreso: Progreso
  valido: boolean
  ultima: string | null
}

const jersey = 'var(--font-jersey), monospace'

export const cuando = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).replace(', ', ' ') : '—')

// La página de prueba /dev/admin-os usa alumnos inventados (ids cortos, sin
// Supabase): ahí las ventanas se llenan con mazos de ejemplo para poder verlas.
export const esDemo = (alumnos: { id: string }[]) => alumnos.length > 0 && alumnos.every((a) => !/^[0-9a-f-]{36}$/i.test(a.id))

export function datosDemo(alumnos: AlumnoMazo[]): Record<string, DatosAlumno> {
  const out: Record<string, DatosAlumno> = {}
  alumnos.forEach((a) => {
    // El número sale del id (no del lugar en la lista), así cada alumno se ve igual en todas las ventanas.
    const i = [...a.id].reduce((n, c) => n + c.charCodeAt(0), 0)
    // Mezcla: publicados (i % 4 = 0 o 2), balanceando (1) e incompletos (3), con los 3 mazos de práctica.
    const m = MAZOS_CPU[Math.floor(i / 2) % MAZOS_CPU.length]
    const fase = i % 4
    const filas = m.cartas.map((c) => ({ ...filaDeCarta(c), sabor: ['frutilla', 'menta', 'limón'][c.id % 3] })).slice(0, fase === 3 ? 4 : 6)
    const tabla: TablaCartas = { columnas: ['id', 'nombre', 'tipo', 'poder', 'rareza', 'color', 'sabor'], filas, createSql: 'CREATE TABLE cartas (…)' }
    const publicado = fase === 0 || fase === 2
    const marcas = publicado ? { reglas: true, where: true, sum: true, '7': true, '8': true, '9': true, '10': true } as const : fase === 1 ? { reglas: true } as const : {}
    const disenos: DisenosMazo = { ...DISENOS_VACIOS, frente: m.arte }
    const foto: FotoPublicada | null = publicado ? {
      titulo: `${m.titulo} de ${a.username}`, lema: m.lema, alias: a.username, equipo: null, columnas: tabla.columnas, filas,
      orden_ids: m.cartas.map((c) => c.id), python_code: 'def carta(fila):\n    return fila["nombre"]', textos_carta: {}, disenos,
      publicado_at: new Date(Date.now() - 3_600_000).toISOString(),
    } : null
    const proyecto: FilaProyecto = {
      user_id: a.id, titulo: foto?.titulo ?? (fase === 1 ? 'Mi mazo' : ''), lema: '', alias: a.username, python_code: publicado ? 'def carta(fila):\n    return fila["nombre"]' : '',
      consultas: [{ nombre: 'orden de batalla', sql: 'SELECT * FROM cartas ORDER BY poder DESC', es_orden_batalla: true }], pasos: marcas, disenos,
      publicado, publicado_snapshot: foto, publicado_at: foto?.publicado_at ?? null,
      // El segundo publicado siguió tocando el mazo después de publicar.
      updated_at: new Date(Date.now() - (fase === 2 ? 0 : 3_600_000 + i * 600_000)).toISOString(),
    }
    const estado = { titulo: proyecto.titulo ?? '', tabla, marcas, ordenOk: true }
    out[a.id] = { proyecto, tabla, progreso: progresoAlumno(estado), valido: validarMazo(filas).ok, ultima: proyecto.updated_at ?? null }
  })
  return out
}

/** Trae todo de a 1000 filas (el límite de Supabase por pedido). */
export async function todo<T>(pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await pedir(desde, desde + 999)
    if (error) throw new Error(error.message)
    out.push(...(data ?? []))
    if (!data || data.length < 1000) return out
  }
}

/** Arma los datos de un alumno: reproduce su Mi Reino y lee la tabla cartas. */
export async function armarDatos(proyecto: FilaProyecto | null, entries: JournalEntry[]): Promise<DatosAlumno> {
  const db = await openReino(activeEntries(entries))
  const tabla = leerTablaCartas(db)
  const consultaOrden = proyecto?.consultas?.find((c) => c.es_orden_batalla)?.sql
  let ordenOk = false
  try { ordenOk = !!consultaOrden && !!db.exec(consultaOrden)[0]?.columns.map((c) => c.toLowerCase()).includes('id') } catch { /* no anda */ }
  db.close()
  const estado = { titulo: proyecto?.titulo ?? '', tabla, marcas: proyecto?.pasos ?? {}, ordenOk }
  const ultimaJournal = entries.filter((e) => e.source !== 'botin').at(-1)?.created_at ?? null
  const ultima = [proyecto?.updated_at, ultimaJournal].filter(Boolean).sort().at(-1) ?? null
  return { proyecto, tabla, progreso: progresoAlumno(estado), valido: !!tabla && validarMazo(tabla.filas).ok, ultima }
}

/** El mazo de un solo alumno (para la ficha de alumnos.exe). */
export async function cargarMazoAlumno(a: AlumnoMazo): Promise<DatosAlumno> {
  if (esDemo([a])) return datosDemo([a])[a.id]
  const sb = createClient()
  const { data: proyecto, error } = await sb.from('area_proyectos').select('*').eq('user_id', a.id).maybeSingle()
  if (error) throw new Error(error.message)
  const entries = await todo<JournalEntry>((d, h) => sb.from('sql_journal').select('statement, source, created_at').eq('user_id', a.id).order('id', { ascending: true }).range(d, h))
  return armarDatos((proyecto as FilaProyecto | null) ?? null, entries)
}

// ── Estado ───────────────────────────────────────────────────────────────

export type TipoEstado = 'publicado' | 'desarrollo' | 'nada'

export interface EstadoMazo {
  tipo: TipoEstado
  /** Para la columna de la lista. */
  corto: string
  /** Siguió cambiando cosas después de publicar (lo publicado es la versión vieja). */
  cambios: boolean
}

/** Lo mínimo para decidir el estado: sirve con la fila liviana de la lista. */
export interface ResumenProyecto { publicado?: boolean | null; publicado_at?: string | null; updated_at?: string | null }

export function estadoMazo(p: ResumenProyecto | null | undefined, extra?: { tabla?: TablaCartas | null; ultima?: string | null }): EstadoMazo {
  if (p?.publicado) {
    const ultima = extra?.ultima ?? p.updated_at ?? null
    const cambios = !!ultima && !!p.publicado_at && Date.parse(ultima) - Date.parse(p.publicado_at) > 60_000
    return { tipo: 'publicado', corto: 'publicado', cambios }
  }
  if (p || extra?.tabla) return { tipo: 'desarrollo', corto: 'armando', cambios: false }
  return { tipo: 'nada', corto: 'sin empezar', cambios: false }
}

/** La marquita de la lista: llena = publicado, punteada = armando, gris = sin empezar. */
export function ChipMazo({ estado }: { estado: EstadoMazo }) {
  return (
    <span className="mazo-chip" data-tipo={estado.tipo} title={estado.cambios ? 'Publicado, con cambios sin publicar' : undefined}>
      {estado.tipo === 'publicado' ? '★ ' : ''}{estado.corto}{estado.cambios ? ' *' : ''}
    </span>
  )
}

// ── Vista del mazo ───────────────────────────────────────────────────────

/** El cartel grande que dice, sin dudas, si el mazo está publicado. */
export function CartelEstado({ d }: { d: DatosAlumno }) {
  const e = estadoMazo(d.proyecto, d)
  const titulo = e.tipo === 'publicado' ? '★ MAZO PUBLICADO' : e.tipo === 'desarrollo' ? 'MAZO EN DESARROLLO' : 'SIN MAZO TODAVÍA'
  const detalle = e.tipo === 'publicado'
    ? `el ${cuando(d.proyecto?.publicado_at)}${d.proyecto?.publicado_snapshot?.completado_por_docente ? ' · lo completaste vos' : ''}${e.cambios ? ` · siguió cambiando después (último cambio ${cuando(d.ultima)}): pelea con lo publicado` : ''}`
    : e.tipo === 'desarrollo'
      ? `no lo publicó · va por ${d.progreso.donde} · ${d.progreso.hechos}/10 pasos${d.tabla ? (d.valido ? ' · cumple las reglas' : ' · todavía no cumple las reglas') : ' · sin tabla cartas'}`
      : 'no abrió el proyecto ni creó la tabla cartas'
  return (
    <div className="mazo-cartel" data-tipo={e.tipo}>
      <span style={{ fontFamily: jersey, fontSize: 22, lineHeight: 1 }}>{titulo}</span>
      <span className="sys-sub">{detalle}</span>
    </div>
  )
}

type Lado = 'publicado' | 'desarrollo'

/** Las cartas con sus dibujos, el dorso, el volteo, el código y las consultas. */
export function VistaMazo({ d }: { d: DatosAlumno }) {
  const foto = d.proyecto?.publicado_snapshot ?? null
  const [lado, setLado] = useState<Lado>(foto ? 'publicado' : 'desarrollo')
  const [cartaSel, setCartaSel] = useState<string | null>(null)
  const verFoto = lado === 'publicado' && !!foto

  const disenos = sanearDisenos(verFoto ? foto.disenos : d.proyecto?.disenos)
  let filas: Record<string, unknown>[] = verFoto ? foto.filas : d.tabla?.filas ?? []
  if (verFoto && foto.orden_ids?.length) {
    // En lo publicado, las cartas van en su orden de batalla.
    const pos = (f: Record<string, unknown>) => { const i = foto.orden_ids.indexOf(Number(f.id)); return i < 0 ? 99 : i }
    filas = [...filas].sort((x, y) => pos(x) - pos(y))
  }
  const codigo = verFoto ? foto.python_code : d.proyecto?.python_code ?? ''
  const consultas: Consulta[] = verFoto ? [] : d.proyecto?.consultas ?? []
  const elegida = filas.find((f) => String(f.id ?? '') === cartaSel) ?? null
  const textoCarta = elegida && verFoto ? foto.textos_carta?.[String(elegida.id)] : undefined
  const problemas = !verFoto && d.tabla ? validarMazo(d.tabla.filas).problemas : []
  const dibujadas = filas.filter((f) => disenos.frente[String(f.id ?? '')]).length

  const cambiar = (l: Lado) => { sfx.click(); setLado(l); setCartaSel(null) }

  return (
    <div className="flex flex-col gap-3">
      {foto && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Qué versión ver">
          <button type="button" className="sys-tool" aria-pressed={lado === 'publicado'} onClick={() => cambiar('publicado')}>Lo publicado</button>
          <button type="button" className="sys-tool" aria-pressed={lado === 'desarrollo'} onClick={() => cambiar('desarrollo')}>Lo que tiene ahora</button>
        </div>
      )}

      {verFoto && <div className="sys-sub">“{foto.titulo}”{foto.lema ? ` · ${foto.lema}` : ''} · alias {foto.alias}</div>}

      {filas.length === 0 ? <p className="sys-sub" style={{ margin: 0 }}>Todavía no creó la tabla cartas.</p> : (
        <>
          <span className="sys-sub">{filas.length} carta{filas.length === 1 ? '' : 's'} · {dibujadas} con dibujo{verFoto ? ' · en su orden de batalla' : ''} · tocá una para verla grande</span>
          <div className="flex flex-wrap gap-2">
            {filas.map((f, i) => {
              const id = String(f.id ?? i)
              return (
                <button key={id} type="button" className="mazo-carta" aria-pressed={cartaSel === id} aria-label={`Ver ${String(f.nombre ?? 'carta')}`}
                  onClick={() => { sfx.click(); setCartaSel(cartaSel === id ? null : id) }}>
                  <CartaPixel fila={f} tamano="chica" arte={disenos.frente[String(f.id ?? '')] ?? null} />
                </button>
              )
            })}
            <span title="Dorso del mazo"><CartaPixel fila={null} bocaAbajo reverso={disenos.reverso} tamano="chica" /></span>
          </div>
          {elegida && (
            <div className="flex flex-wrap items-start gap-3">
              <CartaPixel fila={elegida} tamano="grande" arte={disenos.frente[String(elegida.id ?? '')] ?? null} />
              <dl className="mazo-datos">
                {Object.entries(elegida).map(([k, v]) => (
                  <div key={k}><dt className="label-mono">{k}</dt><dd>{String(v ?? '—')}</dd></div>
                ))}
                {textoCarta && <div><dt className="label-mono">carta(fila)</dt><dd>{textoCarta}</dd></div>}
                <div><dt className="label-mono">dibujo</dt><dd>{disenos.frente[String(elegida.id ?? '')] ? 'sí' : 'no (usa el de PyCraft)'}</dd></div>
              </dl>
            </div>
          )}
          <span className="sys-sub">dorso: {disenos.reverso ? 'dibujado por el alumno' : 'el de PyCraft'} · volteo: {ESTILOS_VOLTEO.find((e) => e.id === disenos.volteo.estilo)?.nombre ?? '—'}</span>
          {problemas.slice(0, 4).map((p, i) => <span key={i} className="sys-sub">✘ {p.mensaje}</span>)}
        </>
      )}

      {codigo && (
        <div>
          <h3 className="label-mono" style={{ marginBottom: 6 }}>Su código Python</h3>
          <pre className="mazo-pre">{codigo}</pre>
        </div>
      )}

      {consultas.length > 0 && (
        <div>
          <h3 className="label-mono" style={{ marginBottom: 6 }}>Sus consultas</h3>
          <div className="flex flex-col gap-2">
            {consultas.map((c, i) => (
              <div key={i}>
                <span className="sys-sub">{c.nombre || `consulta ${i + 1}`}{c.es_orden_batalla ? ' · orden de batalla' : ''}</span>
                <pre className="mazo-pre" style={{ maxHeight: 120 }}>{c.sql}</pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

