'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import ArchitectCanvas from '@/components/game/architect/ArchitectCanvas'
import { bandedGradient } from '@/components/ui/PixelFX'

// ─── La despedida ───────────────────────────────────────────────────────────
// 1. Un glitch tapa la presentación y el Arquitecto aparece en grande.
// 2. Otro glitch se lo lleva junto con todo el fondo (píxeles, la cara, la barra):
//    queda una consola limpia, del color del fondo y nada más.
// 3. La consola imprime la despedida de a una línea: GRACIAS con la letra del
//    título de PyCraft, a los alumnos, a las familias, la descarga y el cierre.
// Es una capa fija sobre toda la pantalla que deja pasar los clics (un clic
// sigue pasando de escena, como en las demás).

const T = {
  glitch1: 900, // entra el glitch y aparece el Arquitecto
  arquitecto: 2600, // lo que se queda mirando
  glitch2: 900, // se lo lleva el glitch y queda la consola
  letra: 32, // ms por letra
  pausa: 420, // entre líneas
  quieto: 9000, // todo a la vista al final
}

type Linea = { texto: string; tipo: 'cmd' | 'titulo' | 'rotulo' | 'texto' | 'blanco' | 'cierre' }

function lineas(fecha: string): Linea[] {
  return [
    { texto: '>>> despedida()', tipo: 'cmd' },
    { texto: '', tipo: 'blanco' },
    { texto: '¡GRACIAS!', tipo: 'titulo' },
    { texto: '', tipo: 'blanco' },
    { texto: '# A los alumnos', tipo: 'rotulo' },
    { texto: 'Por animarse a programar, equivocarse y volver a intentar.', tipo: 'texto' },
    { texto: '', tipo: 'blanco' },
    { texto: '# A las familias', tipo: 'rotulo' },
    { texto: 'Por su compromiso y por acompañar cada clase.', tipo: 'texto' },
    { texto: '', tipo: 'blanco' },
    { texto: '# Sus proyectos', tipo: 'rotulo' },
    { texto: `Desde el ${fecha} se descargan entrando con su usuario y contraseña.`, tipo: 'texto' },
    { texto: '', tipo: 'blanco' },
    { texto: '¡NOS VEMOS EL AÑO QUE VIENE!', tipo: 'cierre' },
  ]
}

const INICIO_CONSOLA = T.glitch1 + T.arquitecto + T.glitch2

/** Cuándo empieza cada línea (ms desde que arranca la consola). */
function horarios(ls: Linea[]) {
  let t = 300
  return ls.map((l) => {
    const desde = t
    t += l.tipo === 'blanco' ? 120 : l.texto.length * T.letra + T.pausa
    return desde
  })
}

export function duracionDespedida(fecha: string) {
  const ls = lineas(fecha)
  const h = horarios(ls)
  const ult = ls[ls.length - 1]
  return INICIO_CONSOLA + h[h.length - 1] + ult.texto.length * T.letra + T.quieto
}

export default function Despedida({ fecha, reduced }: { fecha: string; reduced: boolean }) {
  const [t, setT] = useState(reduced ? Number.MAX_SAFE_INTEGER : 0)
  const [tinta, setTinta] = useState<string | null>(null)
  // La capa va directo en <body>: dentro de la escena, un contenedor con
  // transform la encerraba y no tapaba toda la pantalla.
  const [montada, setMontada] = useState(false)
  useEffect(() => setMontada(true), [])

  useEffect(() => {
    const tx = getComputedStyle(document.documentElement).getPropertyValue('--tx').trim()
    setTinta(tx ? `hsl(${tx})` : '#BFE9FF')
    if (reduced) return
    const t0 = performance.now()
    const id = setInterval(() => setT(performance.now() - t0), 40)
    return () => clearInterval(id)
  }, [reduced])

  const ls = lineas(fecha)
  const h = horarios(ls)
  const conArquitecto = !reduced && t >= T.glitch1 * 0.45 && t < T.glitch1 + T.arquitecto + T.glitch2 * 0.5
  // El fondo tapa todo apenas aparece el Arquitecto y queda tapado hasta el final.
  const tapa = reduced || t >= T.glitch1 * 0.45
  const tc = t - INICIO_CONSOLA

  if (!montada) return null
  return createPortal(
    <div aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 50, pointerEvents: 'none', color: 'hsl(var(--tx))' }}>
      {tapa && <div style={{ position: 'absolute', inset: 0, background: 'hsl(var(--bg))' }} />}

      {conArquitecto && tinta && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 'min(80vw, 72vh)', flexShrink: 0 }}>
            <ArchitectCanvas mode="ascii" color={tinta} bg="transparent" animate glitchy={t > T.glitch1 + T.arquitecto} label="" />
          </div>
        </div>
      )}

      {!reduced && t < T.glitch1 && <Glitch ms={T.glitch1} fuerza={1} />}
      {!reduced && t >= T.glitch1 + T.arquitecto && t < INICIO_CONSOLA && <Glitch ms={T.glitch2} fuerza={1.3} />}

      {(reduced || tc >= 0) && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'clamp(16px, 5vw, 64px)' }}>
          <div style={{ width: 'min(1040px, 100%)', textAlign: 'left' }}>
            {ls.map((l, i) => {
              const desde = h[i]
              if (!reduced && tc < desde) return null
              const n = reduced ? l.texto.length : Math.min(l.texto.length, Math.floor((tc - desde) / T.letra))
              const escribiendo = !reduced && n < l.texto.length
              const ultima = i === ls.length - 1
              const cursor = escribiendo || (ultima && n >= l.texto.length)
              return <Renglon key={i} linea={l} n={n} cursor={cursor} parpadea={!escribiendo && !reduced} />
            })}
          </div>
        </div>
      )}
      <div className="sr-only">
        {ls.filter((l) => l.texto && l.tipo !== 'cmd').map((l) => l.texto.replace(/^# /, '')).join('. ')}
      </div>
    </div>,
    document.body,
  )
}

const mono: CSSProperties = { fontFamily: 'var(--font-mono), monospace', fontVariantLigatures: 'none' }
const banded: CSSProperties = { backgroundImage: bandedGradient(), WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }

function Renglon({ linea, n, cursor, parpadea }: { linea: Linea; n: number; cursor: boolean; parpadea: boolean }) {
  const visible = linea.texto.slice(0, n)
  const resto = linea.texto.slice(n)
  const marca = cursor ? <span className={parpadea ? 'animate-caret' : ''} style={{ display: 'inline-block', width: '0.55em', height: '0.95em', marginLeft: 2, verticalAlign: '-0.1em', background: 'hsl(var(--tx))' }} /> : null
  // El resto va invisible: el renglón ya ocupa su lugar y nada salta al escribir.
  const cuerpo = <>{visible}{marca}<span style={{ visibility: 'hidden' }}>{resto}</span></>

  if (linea.tipo === 'blanco') return <div style={{ height: 'clamp(8px, 1.8vh, 18px)' }} />
  if (linea.tipo === 'cmd') return <div style={{ ...mono, fontSize: 'clamp(1rem, 2.1vw, 1.45rem)', color: 'hsl(var(--tx2))' }}>{cuerpo}</div>
  if (linea.tipo === 'rotulo') return <div style={{ ...mono, fontSize: 'clamp(0.95rem, 1.9vw, 1.3rem)', color: 'hsl(var(--accent))', letterSpacing: '0.04em' }}>{cuerpo}</div>
  if (linea.tipo === 'texto') return <div style={{ ...mono, fontSize: 'clamp(1.05rem, 2.3vw, 1.6rem)', lineHeight: 1.35, color: 'hsl(var(--tx))' }}>{cuerpo}</div>
  const grande = linea.tipo === 'titulo'
  return (
    <div style={{
      fontFamily: 'var(--font-jersey), monospace', lineHeight: 0.95, letterSpacing: '0.02em',
      fontSize: grande ? 'clamp(3.2rem, 11vw, 7.5rem)' : 'clamp(2rem, 5.4vw, 3.8rem)',
      filter: 'drop-shadow(4px 4px 0 hsl(var(--tx) / 0.16))',
    }}>
      <span style={banded}>{visible}</span>
      {marca}
      <span style={{ visibility: 'hidden' }}>{resto}</span>
    </div>
  )
}

/** Bloques de píxeles y franjas que tapan la pantalla un momento (tokens del tema). */
function Glitch({ ms, fuerza }: { ms: number; fuerza: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    c.width = window.innerWidth
    c.height = window.innerHeight
    const root = getComputedStyle(document.documentElement)
    const colores = ['--tx', '--bg', '--tx3', '--accent'].map((v) => `hsl(${root.getPropertyValue(v).trim()})`)
    const t0 = performance.now()
    let ultimo = -1
    // Por intervalo y no por requestAnimationFrame: sigue andando aunque la pestaña no se dibuje.
    const id = setInterval(() => {
      const k = (performance.now() - t0) / ms
      if (k >= 1) { ctx.clearRect(0, 0, c.width, c.height); clearInterval(id); return }
      const paso = Math.floor((performance.now() - t0) / 70)
      if (paso === ultimo) return
      ultimo = paso
      ctx.clearRect(0, 0, c.width, c.height)
      // Sube y baja: fuerte en el medio, donde cambia lo que hay debajo.
      const n = Math.round(70 * fuerza * Math.sin(Math.PI * k))
      for (let i = 0; i < n; i++) {
        const s = [8, 16, 32, 64][Math.floor(Math.random() * 4)]
        const x = Math.floor((Math.random() * c.width) / s) * s
        const y = Math.floor((Math.random() * c.height) / s) * s
        ctx.globalAlpha = 0.4 + Math.random() * 0.5
        ctx.fillStyle = colores[Math.floor(Math.random() * colores.length)]
        if (Math.random() < 0.25) ctx.fillRect(0, y, c.width, 3 + Math.random() * 14)
        else ctx.fillRect(x, y, s, s)
      }
    }, 35)
    return () => clearInterval(id)
  }, [ms, fuerza])
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
}
