'use client'

import { useEffect, useState } from 'react'
import Win from '@/components/ui/Win'
import { completarMazo, mazoCompletoValido, type MazoCompletado } from '@/lib/game/cartas/completar'
import { PLANTILLAS_FRENTE } from '@/lib/game/cartas/plantillas-arte'
import { filaDeCarta, porPoder } from '@/lib/game/cartas/reglas'
import { EQUIPO_POR_TURNO, limitar, type FotoPublicada } from '@/lib/game/cartas/area-store'
import { DISENOS_VACIOS, sanearDisenos, type DisenosMazo } from '@/lib/game/cartas/paleta'

// ─── Completar mazo (docente) ────────────────────────────────────────────────
// Para el alumno que no llegó a publicar: arma un mazo con las cartas que haya
// hecho (más relleno), muestra cómo queda y, solo al confirmar, lo publica en
// su cuenta (va a la muestra y pelea con el Arquitecto). No toca su Mi Reino
// ni su código; si después publica él, su foto pisa esta.
// Con `foto` (un mazo ya publicado que rompe las reglas) lo ARREGLA: parte de
// las cartas publicadas, corrige lo que rompe las reglas y conserva todo lo
// demás de su foto (título, código, dibujos, gritos, frases, orden).

export interface AlumnoSinMazo { userId: string; username: string; alias: string; aulaId: string | null; turno: string | null }

interface Cargado {
  mazo: MazoCompletado
  titulo: string
  lema: string
  python_code: string
  disenos: DisenosMazo
  teniaCartas: number
}

const jersey = 'var(--font-jersey), monospace'

/** Arreglar un mazo publicado: las cartas salen de la foto, no del reino. */
function desdeFoto(foto: FotoPublicada): Cargado {
  const filas = Array.isArray(foto.filas) ? foto.filas : []
  return {
    mazo: completarMazo(filas),
    titulo: foto.titulo ?? '',
    lema: foto.lema ?? '',
    python_code: foto.python_code ?? '',
    disenos: sanearDisenos(foto.disenos),
    teniaCartas: filas.length,
  }
}

async function cargar(a: AlumnoSinMazo): Promise<Cargado> {
  const { createClient } = await import('@/lib/supabase/client')
  const sb = createClient()
  const [{ data: journal, error: ej }, { data: proyecto }] = await Promise.all([
    sb.from('sql_journal').select('statement, source, created_at').eq('user_id', a.userId).order('id', { ascending: true }).limit(5000),
    sb.from('area_proyectos').select('titulo, lema, python_code, disenos').eq('user_id', a.userId).maybeSingle(),
  ])
  if (ej) throw new Error(ej.message)
  const { activeEntries } = await import('@/lib/game/reino-store')
  const { openReino } = await import('@/lib/game/reino-engine')
  const { leerTablaCartas } = await import('@/lib/game/cartas/mazo')
  const db = await openReino(activeEntries((journal ?? []) as never))
  let filas: Record<string, unknown>[] = []
  try { filas = leerTablaCartas(db)?.filas ?? [] } finally { db.close() }
  const p = (proyecto ?? {}) as { titulo?: string; lema?: string; python_code?: string; disenos?: unknown }
  return {
    mazo: completarMazo(filas),
    titulo: p.titulo ?? '',
    lema: p.lema ?? '',
    python_code: p.python_code ?? '',
    disenos: proyecto ? sanearDisenos(p.disenos) : DISENOS_VACIOS,
    teniaCartas: filas.length,
  }
}

export default function CompletarMazo({ alumno, foto: fotoVieja, onCerrar, onPublicado }: { alumno: AlumnoSinMazo; foto?: FotoPublicada; onCerrar: () => void; onPublicado: () => void }) {
  const [datos, setDatos] = useState<Cargado | null>(null)
  const [error, setError] = useState('')
  const [alias, setAlias] = useState(alumno.alias)
  const [titulo, setTitulo] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let vivo = true
    ;(fotoVieja ? Promise.resolve(desdeFoto(fotoVieja)) : cargar(alumno))
      .then((d) => { if (vivo) { setDatos(d); setTitulo(d.titulo || 'Mi mazo') } })
      .catch((e: Error) => { if (vivo) setError(`No se pudo leer su reino: ${e.message}`) })
    return () => { vivo = false }
  }, [alumno, fotoVieja])

  const publicar = async () => {
    if (!datos || !alias.trim() || !mazoCompletoValido(datos.mazo.cartas)) return
    setGuardando(true)
    setError('')
    try {
      const { cartas, rellenos } = datos.mazo
      const frente = { ...datos.disenos.frente }
      for (const [id, plantilla] of Object.entries(rellenos)) {
        const t = PLANTILLAS_FRENTE.find((x) => x.id === plantilla)
        if (t) frente[id] = { p: t.p, liso: false }
      }
      // Al arreglar, se respeta el orden de batalla que eligió (las cartas que siguen), y las nuevas van al final.
      const ids = new Set(cartas.map((c) => c.id))
      const orden: number[] = fotoVieja ? (fotoVieja.orden_ids ?? []).filter((id, i, xs) => ids.has(id) && xs.indexOf(id) === i) : []
      let mano = cartas.filter((c) => !orden.includes(c.id))
      while (mano.length) { const c = porPoder({ mano, manoRival: [], ronda: 1, rng: Math.random }); orden.push(c.id); mano = mano.filter((x) => x.id !== c.id) }
      const ahora = new Date().toISOString()
      const foto: FotoPublicada = {
        ...(fotoVieja ?? {}),
        titulo: limitar('titulo', titulo.trim() || 'Mi mazo'),
        lema: datos.lema,
        alias: limitar('alias', alias.trim()),
        equipo: EQUIPO_POR_TURNO[alumno.turno ?? ''] ?? fotoVieja?.equipo ?? null,
        columnas: ['id', 'nombre', 'tipo', 'poder', 'rareza', 'color'],
        filas: cartas.map(filaDeCarta),
        orden_ids: orden,
        python_code: datos.python_code,
        textos_carta: fotoVieja?.textos_carta ?? {},
        disenos: { ...datos.disenos, frente },
        publicado_at: ahora,
        completado_por_docente: true,
      }
      const { createClient } = await import('@/lib/supabase/client')
      const { error: e } = await createClient().from('area_proyectos').upsert({
        user_id: alumno.userId, aula_id: alumno.aulaId, alias: foto.alias,
        publicado: true, publicado_snapshot: foto, publicado_at: ahora,
      })
      if (e) throw new Error(e.message)
      onPublicado()
    } catch (e) {
      setError(`No se pudo publicar: ${(e as Error).message}`)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" style={{ background: 'hsl(var(--bg) / 0.78)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onCerrar() }}>
      <div className="w-full win-pop" style={{ maxWidth: 560 }}>
        <Win title={fotoVieja ? 'ARREGLAR_MAZO.EXE' : 'COMPLETAR_MAZO.EXE'} active onClose={onCerrar} bodyStyle={{ padding: 16 }}>
          {!datos && !error && <p role="status">Leyendo su reino…</p>}
          {fotoVieja && datos && <p className="label-mono" style={{ marginBottom: 8 }}>Mazo publicado que rompe las reglas: se arregla y se vuelve a publicar.</p>}
          {error && <p role="alert">{error}</p>}
          {datos && (
            <>
              <p className="label-mono" style={{ marginBottom: 8 }}>
                {fotoVieja ? `Publicó ${datos.teniaCartas} carta${datos.teniaCartas === 1 ? '' : 's'}` : datos.teniaCartas ? `Tenía ${datos.teniaCartas} carta${datos.teniaCartas === 1 ? '' : 's'}` : 'No tenía cartas'} · {datos.python_code.trim() ? 'tiene código' : 'sin código (pelea con la carta de repuesto)'}
              </p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16 }}>
                <tbody>
                  {datos.mazo.cartas.map((c) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid hsl(var(--tx3))' }}>
                      <td>{c.nombre}{datos.mazo.rellenos[String(c.id)] ? <span style={{ color: 'hsl(var(--tx3))' }}> · relleno</span> : null}</td>
                      <td className="tabular" style={{ fontFamily: jersey, fontSize: 19 }}>{c.poder}</td>
                      <td>{c.rareza}</td>
                      <td>{c.color}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {datos.mazo.cambios.length > 0 && (
                <ul style={{ marginTop: 8, fontSize: 15, color: 'hsl(var(--tx2))' }}>
                  {datos.mazo.cambios.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              )}
              <div className="flex gap-3" style={{ marginTop: 12, flexWrap: 'wrap' }}>
                <label className="flex flex-col" style={{ flex: '1 1 160px' }}>
                  <span className="label-mono">Alias (lo que se ve en la muestra)</span>
                  <input className="input" value={alias} maxLength={20} onChange={(e) => setAlias(e.target.value)} placeholder="obligatorio" />
                </label>
                <label className="flex flex-col" style={{ flex: '1 1 200px' }}>
                  <span className="label-mono">Título del mazo</span>
                  <input className="input" value={titulo} maxLength={60} onChange={(e) => setTitulo(e.target.value)} />
                </label>
              </div>
              <div className="flex gap-2" style={{ marginTop: 14, justifyContent: 'flex-end' }}>
                <button type="button" className="sys-tool" onClick={onCerrar}>Cancelar</button>
                <button type="button" className="sys-tool sys-tool--solid" disabled={guardando || !alias.trim()} onClick={publicar}>
                  {guardando ? 'Publicando…' : fotoVieja ? 'Publicar arreglado' : 'Publicar en su cuenta'}
                </button>
              </div>
            </>
          )}
        </Win>
      </div>
    </div>
  )
}
