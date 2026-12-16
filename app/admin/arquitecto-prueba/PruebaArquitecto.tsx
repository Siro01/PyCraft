'use client'

import { useEffect, useMemo, useState } from 'react'
import Win from '@/components/ui/Win'
import { MAZO_ARQUITECTO } from '@/lib/game/cartas/cpu'
import { SOLUCION_INVOCAR, sqlCartasDesdeFoto, type EstadoCarta } from '@/lib/game/cartas/arquitecto'
import { alAzar, crearRng, jugarPartida, porPoder, validarMazo, type Carta, type Estrategia } from '@/lib/game/cartas/reglas'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'
import CompletarMazo, { type AlumnoSinMazo } from './CompletarMazo'

// ─── Prueba de los mazos reales contra el Arquitecto (solo lectura) ─────────
// Por cada mazo publicado: ¿cumple las reglas?, % de victorias en 2000
// partidas de mayor a menor y 2000 al azar, ¿su carta() anda? y ¿el golpe 1
// con la solución imprime todas sus cartas? Todo corre en este navegador.

export interface MazoPrueba { key: string; alias: string; aula: string; foto: FotoPublicada; alumno: AlumnoSinMazo }
export interface SinMazo { key: string; alias: string; aula: string; proyecto: boolean; alumno: AlumnoSinMazo }

const PARTIDAS = 2000
const MINIMO = 40
const PROMEDIO_OK = 60
const jersey = 'var(--font-jersey), monospace'

/** % de victorias (los empates no cuentan: hay que ganar). */
function medir(cartas: Carta[], est: Estrategia, rival: Carta[], seed: number): number {
  const rng = crearRng(seed)
  let g = 0
  for (let i = 0; i < PARTIDAS; i++) {
    if (jugarPartida(cartas, rival, est, alAzar, Math.floor(rng() * 2 ** 31)).ganador === 'a') g++
  }
  return (100 * g) / PARTIDAS
}

const RIVAL = MAZO_ARQUITECTO.cartas
const RIVAL_BAJO = RIVAL.map((c) => (c.nombre === 'Plano Maestro' || c.nombre === 'Regla de Hierro' ? { ...c, poder: c.poder - 1 } : c))

interface Py { carta: EstadoCarta | 'cargando'; invoca: boolean | null }

/** Copia las cartas y el código de un mazo a la cuenta TEST, ya publicado.
 *  El original no se toca. aula_id queda vacío: la copia no aparece en los duelos del aula. */
async function copiarATest(m: MazoPrueba, testId: string): Promise<string | null> {
  const { createClient } = await import('@/lib/supabase/client')
  const sb = createClient()
  const statements = ['DROP TABLE IF EXISTS cartas;', ...sqlCartasDesdeFoto(m.foto)]
  const j = await sb.from('sql_journal').insert(statements.map((statement) => ({ user_id: testId, statement, source: 'libre' })))
  if (j.error) return j.error.message
  const ahora = new Date().toISOString()
  const foto = { ...m.foto, alias: 'TEST', equipo: null, publicado_at: ahora }
  const a = await sb.from('area_proyectos').upsert({
    user_id: testId, aula_id: null, titulo: m.foto.titulo, lema: m.foto.lema, alias: 'TEST', python_code: m.foto.python_code ?? '',
    consultas: [], pasos: {}, sin_red: {}, disenos: m.foto.disenos, publicado: true, publicado_snapshot: foto, publicado_at: ahora, updated_at: ahora,
  })
  return a.error ? a.error.message : null
}

export default function PruebaArquitecto({ mazos, sinMazo, testId }: { mazos: MazoPrueba[]; sinMazo: SinMazo[]; testId: string | null }) {
  const [copia, setCopia] = useState('')
  const [completar, setCompletar] = useState<AlumnoSinMazo | null>(null)
  const [arreglar, setArreglar] = useState<MazoPrueba | null>(null)
  const [arreglados, setArreglados] = useState<string[]>([])
  const [completados, setCompletados] = useState<string[]>([])
  const filas = useMemo(() => mazos.map((m, i) => {
    const v = validarMazo(Array.isArray(m.foto.filas) ? m.foto.filas : [])
    const ok = v.ok
    return {
      ...m,
      valido: ok,
      problema: v.problemas[0]?.mensaje ?? '',
      mayor: ok ? medir(v.cartas, porPoder, RIVAL, 100 + i) : null,
      azar: ok ? medir(v.cartas, alAzar, RIVAL, 900 + i) : null,
      mayorBajo: ok ? medir(v.cartas, porPoder, RIVAL_BAJO, 100 + i) : null,
      azarBajo: ok ? medir(v.cartas, alAzar, RIVAL_BAJO, 900 + i) : null,
    }
  }), [mazos])

  const validos = filas.filter((f) => f.valido)
  const prom = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0 }
  const promMayor = prom(validos.map((f) => f.mayor))
  const promAzar = prom(validos.map((f) => f.azar))
  const ajustar = validos.length > 0 && promMayor < PROMEDIO_OK

  // Python, de a un mazo por vez (Pyodide corre en esta pestaña).
  const [py, setPy] = useState<Record<string, Py>>({})
  useEffect(() => {
    let vivo = true
    void (async () => {
      const { reinoDesdeFoto, probarCartaGuardada, ejecutarInvocar } = await import('@/lib/game/cartas/arquitecto-cliente')
      for (const m of mazos) {
        if (!vivo) return
        setPy((p) => ({ ...p, [m.key]: { carta: 'cargando', invoca: null } }))
        try {
          const reino = await reinoDesdeFoto(m.foto)
          const codigo = m.foto.python_code ?? ''
          const carta = await probarCartaGuardada(codigo, reino)
          const r = await ejecutarInvocar(SOLUCION_INVOCAR, carta === 'propia' ? codigo : '', reino)
          const nombres = (Array.isArray(m.foto.filas) ? m.foto.filas : []).map((f) => String(f.nombre ?? ''))
          const invoca = !r.error && r.revision.ok && nombres.every((n) => r.output.includes(n))
          if (vivo) setPy((p) => ({ ...p, [m.key]: { carta, invoca } }))
        } catch {
          if (vivo) setPy((p) => ({ ...p, [m.key]: { carta: 'error', invoca: false } }))
        }
      }
    })()
    return () => { vivo = false }
  }, [mazos])

  const pct = (x: number | null) => (x === null ? '—' : `${x.toFixed(0)} %`)
  // Marca de alerta: en los temas 1-bit, --danger es el color de tinta (video inverso); en el rojo, rojo.
  const rojo = { background: 'hsl(var(--danger))', color: 'hsl(var(--bg))', fontWeight: 700, padding: '0 4px' } as const
  const terminados = Object.values(py).filter((p) => p.carta !== 'cargando').length

  return (
    <main className="min-h-screen desk-theme p-4" style={{ maxWidth: 1180, margin: '0 auto' }}>
      <Win title="ARQUITECTO_PRUEBA.EXE" active bodyStyle={{ padding: 16 }}>
        <p className="label-mono" style={{ marginBottom: 12 }}>
          Solo lectura · {mazos.length} mazos publicados · {PARTIDAS} partidas por columna · Python {terminados}/{mazos.length}
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16 }}>
            <thead>
              <tr className="label-mono" style={{ textAlign: 'left', borderBottom: '2px solid hsl(var(--tx))' }}>
                <th>Alias</th><th>Aula</th><th>Válido</th><th>Mayor a menor</th><th>Al azar</th>
                {ajustar && <><th>Mayor (−1)</th><th>Azar (−1)</th></>}
                <th>carta()</th><th>Invocar</th>{testId && <th />}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => {
                const p = py[f.key]
                return (
                  <tr key={f.key} style={{ borderBottom: '1px solid hsl(var(--tx3))' }}>
                    <td>{f.alias}</td>
                    <td>{f.aula}</td>
                    <td style={f.valido ? undefined : rojo} title={f.problema}>
                      {f.valido ? 'sí' : arreglados.includes(f.key) ? <b>arreglado ✓</b> : <>
                        no: {f.problema}{' '}
                        <button type="button" className="sys-tool" onClick={() => setArreglar(f)} title="Corrige lo que rompe las reglas (con relleno si faltan cartas), conserva su código y sus dibujos, y lo vuelve a publicar">arreglar mazo</button>
                      </>}
                    </td>
                    <td style={f.mayor !== null && f.mayor < MINIMO ? rojo : undefined}>{pct(f.mayor)}</td>
                    <td>{pct(f.azar)}</td>
                    {ajustar && <><td>{pct(f.mayorBajo)}</td><td>{pct(f.azarBajo)}</td></>}
                    <td style={p && p.carta !== 'propia' && p.carta !== 'cargando' ? rojo : undefined}>
                      {!p ? '…' : p.carta === 'cargando' ? 'probando…' : p.carta === 'propia' ? 'anda' : `falla (${p.carta})`}
                    </td>
                    <td style={p?.invoca === false ? rojo : undefined}>{!p || p.invoca === null ? '…' : p.invoca ? 'imprime todas' : 'no'}</td>
                    {testId && (
                      <td>
                        {f.valido && (
                          <button type="button" className="sys-tool" title="Copia las cartas y el código a la cuenta TEST, ya publicado. El original no se toca."
                            onClick={async () => { setCopia('copiando…'); const e = await copiarATest(f, testId); setCopia(e ? `No se pudo copiar: ${e}` : `Copiado a TEST: el mazo de ${f.alias}.`) }}>
                            copiar a TEST
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr style={{ borderTop: '2px solid hsl(var(--tx))', fontFamily: jersey, fontSize: 20 }}>
                <td colSpan={3}>Promedio ({validos.length} válidos)</td>
                <td style={promMayor < PROMEDIO_OK ? rojo : undefined}>{pct(promMayor)}</td>
                <td>{pct(promAzar)}</td>
                {ajustar && <><td>{pct(prom(validos.map((f) => f.mayorBajo)))}</td><td>{pct(prom(validos.map((f) => f.azarBajo)))}</td></>}
                <td colSpan={testId ? 3 : 2} />
              </tr>
            </tfoot>
          </table>
        </div>
        {copia && <p role="status" style={{ marginTop: 10 }}>{copia}</p>}
        {ajustar && (
          <p style={{ marginTop: 10 }}>El promedio de mayor a menor da menos de {PROMEDIO_OK} %: las columnas (−1) miden con Plano Maestro y Regla de Hierro un punto más bajos.</p>
        )}

        <h2 style={{ fontFamily: jersey, fontSize: 24, marginTop: 20 }}>Sin mazo publicado ({sinMazo.length})</h2>
        <ul style={{ columns: 2, fontSize: 16 }}>
          {sinMazo.map((s) => (
            <li key={s.key} style={{ breakInside: 'avoid', marginBottom: 4 }}>
              {s.alias} · {s.aula}{s.proyecto ? '' : ' · nunca abrió AreaTrabajo'}{' '}
              {completados.includes(s.key)
                ? <b>· publicado ✓</b>
                : <button type="button" className="sys-tool" onClick={() => setCompletar(s.alumno)} title="Arma un mazo con sus cartas (más relleno) y, si confirmás, lo publica en su cuenta">completar mazo</button>}
            </li>
          ))}
        </ul>
      </Win>
      {arreglar && (
        <CompletarMazo
          alumno={{ ...arreglar.alumno, alias: arreglar.alias }}
          foto={arreglar.foto}
          onCerrar={() => setArreglar(null)}
          onPublicado={() => { setArreglados((c) => [...c, arreglar.key]); setArreglar(null) }}
        />
      )}
      {completar && (
        <CompletarMazo
          alumno={completar}
          onCerrar={() => setCompletar(null)}
          onPublicado={() => { setCompletados((c) => [...c, completar.userId]); setCompletar(null) }}
        />
      )}
    </main>
  )
}
