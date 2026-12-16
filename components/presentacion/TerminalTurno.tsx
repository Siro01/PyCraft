'use client'

import { useEffect, useRef, useState } from 'react'
import Win from '@/components/ui/Win'
import { bandedGradient } from '@/components/ui/PixelFX'
import { tablaPsql } from '@/lib/game/presentacion'

// ─── El turno, presentado por la terminal ───────────────────────────────────
// Entra con un glitch leve (bloques de píxeles y un temblor cortito, como el
// crash del login pero suave). Después, en una terminal grande, se tipea un
// comando de Python que dibuja el título del turno (como PYCRAFT) y una
// consulta que imprime sus datos en una tabla al estilo psql. Todo despacio:
// la escena queda quieta varios segundos para que se lea.

const T = {
  glitch: 520,
  cmd1: 800, // empieza a tipear presentar(...)
  letra: 55, // ms por letra tipeada
  titulo: 600, // después del comando 1
  cmd2: 1700, // después del título
  fila: 380, // ms entre filas de la tabla
  quieto: 6500, // lo que queda todo a la vista
}
const banded = { backgroundImage: bandedGradient(), WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' } as const
const mono = 'var(--font-mono), monospace'

function guion(turno: string, filas: [string, number][]) {
  const c1 = `presentar("${turno}")`
  const c2 = `sql("SELECT dato, valor FROM turnos WHERE turno = '${turno}'")`
  const tabla = tablaPsql(['dato', 'valor'], filas)
  const t1 = T.cmd1
  const tTitulo = t1 + c1.length * T.letra + T.titulo
  const t2 = tTitulo + T.cmd2
  const tTabla = t2 + c2.length * (T.letra * 0.6) + 500
  const fin = tTabla + tabla.length * T.fila + T.quieto
  return { c1, c2, tabla, t1, tTitulo, t2, tTabla, fin }
}

/** Lo que dura la escena de un turno. */
export function duracionTurno(turno: string, filas: [string, number][]) {
  return Math.round(guion(turno, filas).fin)
}

export default function TerminalTurno({ turno, filas, reduced }: { turno: string; filas: [string, number][]; reduced: boolean }) {
  const g = guion(turno, filas)
  const [t, setT] = useState(reduced ? Number.MAX_SAFE_INTEGER : 0)

  useEffect(() => {
    if (reduced) return
    const t0 = performance.now()
    const id = setInterval(() => setT(performance.now() - t0), 40)
    return () => clearInterval(id)
  }, [reduced])

  const tipeado = (texto: string, desde: number, ms: number) => texto.slice(0, Math.max(0, Math.min(texto.length, Math.floor((t - desde) / ms))))
  const c1 = tipeado(g.c1, g.t1, T.letra)
  const c2 = tipeado(g.c2, g.t2, T.letra * 0.6)
  const filasVisibles = t < g.tTabla ? 0 : Math.min(g.tabla.length, 1 + Math.floor((t - g.tTabla) / T.fila))
  const escribiendo1 = t >= g.t1 && c1.length < g.c1.length
  const escribiendo2 = t >= g.t2 && c2.length < g.c2.length
  const prompt = <span style={{ color: 'hsl(var(--tx3))' }}>{'>>> '}</span>
  const cursor = <span className="animate-caret" aria-hidden>█</span>

  return (
    <>
    {/* Afuera del que tiembla: con un transform, el canvas fijo dejaría de cubrir la pantalla. */}
    {!reduced && t < T.glitch && <GlitchLeve />}
    <div className={`relative${!reduced && t < T.glitch ? ' pres-tiembla' : ''}`} style={{ width: 'min(1080px, 94vw)' }}>
      <Win
        active
        title={`TERMINAL · turno_${turno === 'mañana' ? 'manana' : turno}.py`}
        bodyStyle={{ padding: 'clamp(16px, 3vw, 32px)', textAlign: 'left', fontFamily: mono, fontSize: 'clamp(1rem, 2.1vw, 1.6rem)', lineHeight: 1.35,
          // Sin ligaduras: si no, "---+" de la tabla sale más ancho que las filas.
          fontVariantLigatures: 'none', fontFeatureSettings: '"calt" 0, "liga" 0', minHeight: 'min(62vh, 560px)' }}
      >
        <div aria-hidden>
          {t >= g.t1 && <div>{prompt}{c1}{escribiendo1 && cursor}</div>}
          {t >= g.tTitulo && (
            <div className="wallpaper-title" style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: 'clamp(3rem, 10vw, 7.5rem)', lineHeight: 0.95, letterSpacing: '0.02em', margin: 'clamp(10px, 2vh, 20px) 0 clamp(14px, 3vh, 28px)', filter: 'drop-shadow(4px 4px 0 hsl(var(--tx) / 0.16))' }}>
              <span className="title-build inline-block" style={banded}>TURNO {turno.toUpperCase()}</span>
            </div>
          )}
          {t >= g.t2 && <div style={{ wordBreak: 'break-all' }}>{prompt}{c2}{escribiendo2 && cursor}</div>}
          {filasVisibles > 0 && (
            <pre style={{ margin: 'clamp(8px, 1.6vh, 14px) 0 0', fontFamily: mono, fontSize: 'inherit', lineHeight: 1.3, whiteSpace: 'pre' }}>
              {g.tabla.slice(0, filasVisibles).map((l, k) => (
                <div key={k} className="pres-aparece" style={{ color: k === 0 || k === g.tabla.length - 1 ? 'hsl(var(--tx2))' : k === 1 ? 'hsl(var(--tx3))' : 'hsl(var(--tx))' }}>
                  {l || ' '}
                </div>
              ))}
            </pre>
          )}
          {filasVisibles === g.tabla.length && <div style={{ marginTop: 'clamp(6px, 1.4vh, 12px)' }}>{prompt}{cursor}</div>}
        </div>
        {/* Para lectores de pantalla, todo junto y de una. */}
        <div className="sr-only">
          Turno {turno}: {filas.map(([d, v]) => `${v} ${d}`).join(', ')}.
        </div>
      </Win>
    </div>
    </>
  )
}

/** Bloques de píxeles que tapan y destapan la pantalla medio segundo (tokens del tema). */
function GlitchLeve() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    c.width = window.innerWidth
    c.height = window.innerHeight
    const root = getComputedStyle(document.documentElement)
    const colores = ['--tx', '--bg', '--tx3', '--accent'].map((n) => `hsl(${root.getPropertyValue(n).trim()})`)
    let raf = 0
    const t0 = performance.now()
    let ultimo = -1
    const cuadro = (now: number) => {
      const k = (now - t0) / T.glitch
      if (k >= 1) { ctx.clearRect(0, 0, c.width, c.height); return }
      // A pasos de 70 ms, como frames: cada paso borra y tira bloques nuevos (cada vez menos).
      const paso = Math.floor((now - t0) / 70)
      if (paso !== ultimo) {
        ultimo = paso
        ctx.clearRect(0, 0, c.width, c.height)
        const n = Math.round(46 * (1 - k))
        for (let i = 0; i < n; i++) {
          const s = [8, 16, 32, 64][Math.floor(Math.random() * 4)]
          const x = Math.floor((Math.random() * c.width) / s) * s
          const y = Math.floor((Math.random() * c.height) / s) * s
          ctx.globalAlpha = 0.35 + Math.random() * 0.45
          ctx.fillStyle = colores[Math.floor(Math.random() * colores.length)]
          if (Math.random() < 0.22) ctx.fillRect(0, y, c.width, 3 + Math.random() * 12)
          else ctx.fillRect(x, y, s, s)
        }
        ctx.globalAlpha = 1
      }
      raf = requestAnimationFrame(cuadro)
    }
    raf = requestAnimationFrame(cuadro)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} aria-hidden className="fixed inset-0 pointer-events-none" style={{ width: '100vw', height: '100vh', zIndex: 50, imageRendering: 'pixelated' }} />
}
