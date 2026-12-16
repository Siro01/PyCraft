'use client'

import { useEffect, useRef, useState } from 'react'

// ─── ¿Qué habilidades blandas practicaron? ──────────────────────────────────
// Un menú de pantalla chica: las palabras ya están escritas y una barra en
// tinta baja de a una, seleccionándolas (la palabra elegida queda en negativo).
// De vez en cuando una palabra se pixela en bloques cada vez más grandes y se
// vuelve a armar. Cada palabra es un canvas: así el pixelado es de verdad
// (se dibuja chiquito y se agranda sin suavizar).
// Plano fijo de 960×540, escalado al ancho de la pantalla.

const W = 960
const H = 540
const ARRIBA = 92 // lugar de la pregunta
const FILA = 60
const LETRA = 46
const MARGEN = 44

const T = {
  inicio: 1200, // las palabras quietas antes de que aparezca la barra
  paso: 2300, // lo que la barra se queda en cada una
  baja: 260, // lo que tarda en bajar a la siguiente
  final: 1800,
}
// Bloques del pixelado (en píxeles del plano): se rompe y se vuelve a armar.
const ROTURA = [1, 2, 4, 7, 11, 16, 11, 7, 4, 2, 1]
const MS_ROTURA = 85
const CADA = 1700 // cada cuánto se pixela alguna

export function duracionBlandas(n: number) {
  return T.inicio + n * T.paso + T.final
}

/** Qué palabra se pixela en el momento t y con qué bloque (1 = nítida). */
function bloqueDe(t: number, fila: number, n: number, elegida: number): number {
  if (t < T.inicio) return 1
  const k = Math.floor((t - T.inicio) / CADA)
  const dentro = t - T.inicio - k * CADA
  const i = Math.floor(dentro / MS_ROTURA)
  if (i >= ROTURA.length) return 1
  // Una por vez, salteando a la elegida (que se lea bien). Fija por k, sin azar.
  let cual = (k * 3 + 1) % n
  if (cual === elegida) cual = (cual + 2) % n
  return cual === fila ? ROTURA[i] : 1
}

export default function HabilidadesBlandas({ pregunta, habilidades, reduced }: { pregunta: string; habilidades: string[]; reduced: boolean }) {
  const [t, setT] = useState(reduced ? T.inicio : 0)
  const caja = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(1)
  const [fuente, setFuente] = useState<string | null>(null)
  const [tinta, setTinta] = useState({ tx: '#fff', bg: '#000' })

  useEffect(() => {
    const el = caja.current
    if (!el) return
    const medir = () => setEscala(el.clientWidth / W)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    // Los canvas necesitan la fuente ya cargada y los colores del tema en valores.
    const css = getComputedStyle(document.documentElement)
    const hsl = (v: string, d: string) => (css.getPropertyValue(v).trim() ? `hsl(${css.getPropertyValue(v).trim()})` : d)
    setTinta({ tx: hsl('--tx', '#fff'), bg: hsl('--bg', '#000') })
    const probe = document.createElement('span')
    probe.style.fontFamily = 'var(--font-jersey), monospace'
    document.body.appendChild(probe)
    const familia = getComputedStyle(probe).fontFamily
    probe.remove()
    document.fonts.load(`${LETRA}px ${familia}`).catch(() => {}).finally(() => setFuente(familia))
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (reduced) return
    const t0 = performance.now()
    const id = setInterval(() => setT(performance.now() - t0), 40)
    return () => clearInterval(id)
  }, [reduced])

  const n = habilidades.length
  const alto = n * FILA
  const top = ARRIBA + (H - ARRIBA - alto) / 2
  // La barra: escondida al principio, después baja de a una; al final queda en la última.
  const elegida = t < T.inicio ? -1 : Math.min(n - 1, Math.floor((t - T.inicio) / T.paso))
  const conBarra = reduced || elegida >= 0
  const filaBarra = reduced ? 0 : Math.max(0, elegida)
  // Baja en 4 saltos al cambiar de palabra (por el reloj de la escena: una
  // transición CSS se traba si la pestaña no se está dibujando).
  const desde = T.inicio + filaBarra * T.paso
  const avance = filaBarra === 0 || reduced ? 1 : Math.min(1, Math.ceil(((t - desde) / T.baja) * 4) / 4)
  const yBarra = top + (filaBarra - 1 + Math.max(0, avance)) * FILA

  return (
    <div ref={caja} style={{ width: 'min(1100px, 96vw, 170vh)', aspectRatio: `${W} / ${H}`, position: 'relative' }}>
      <div aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${escala})`, transformOrigin: '0 0' }}>
        <div style={{
          position: 'absolute', left: MARGEN, right: MARGEN, top: 18,
          fontFamily: 'var(--font-mono), monospace', fontSize: 26, letterSpacing: '0.04em', color: 'hsl(var(--tx2))',
        }}>
          {pregunta}
        </div>
        {conBarra && (
          <div style={{
            position: 'absolute', left: 0, width: W, height: FILA, top: yBarra,
            background: 'hsl(var(--tx))',
          }} />
        )}
        {fuente && habilidades.map((h, i) => (
          <Palabra
            key={h}
            texto={h}
            top={top + i * FILA}
            fuente={fuente}
            color={conBarra && avance >= 1 && i === filaBarra ? tinta.bg : tinta.tx}
            bloque={reduced ? 1 : bloqueDe(t, i, n, filaBarra)}
          />
        ))}
      </div>
      <p className="sr-only">{pregunta} {habilidades.join(', ')}.</p>
    </div>
  )
}

/** Una palabra en canvas. Con bloque > 1 se dibuja chiquita y se agranda sin
 *  suavizar: queda hecha de cuadrados de ese tamaño. */
function Palabra({ texto, top, fuente, color, bloque }: { texto: string; top: number; fuente: string; color: string; bloque: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const ancho = W - MARGEN * 2
  const RES = 2 // resolución del canvas sobre el plano, para que se vea nítida al escalar

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    ctx.clearRect(0, 0, cv.width, cv.height)
    const dibujar = (c: CanvasRenderingContext2D, k: number) => {
      c.font = `${LETRA * k}px ${fuente}`
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.fillText(texto, 0, (FILA * k) / 2 + 2 * k)
    }
    if (bloque <= 1) { dibujar(ctx, RES); return }
    const chico = document.createElement('canvas')
    chico.width = Math.max(1, Math.ceil(ancho / bloque))
    chico.height = Math.max(1, Math.ceil(FILA / bloque))
    const c2 = chico.getContext('2d')
    if (!c2) return
    dibujar(c2, 1 / bloque)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(chico, 0, 0, chico.width * bloque * RES, chico.height * bloque * RES)
  }, [texto, fuente, color, bloque, ancho])

  return (
    <canvas
      ref={ref}
      width={ancho * RES}
      height={FILA * RES}
      style={{ position: 'absolute', left: MARGEN, top, width: ancho, height: FILA, imageRendering: 'pixelated' }}
    />
  )
}
