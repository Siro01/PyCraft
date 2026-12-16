'use client'

import { useEffect, useRef } from 'react'
import { BAND_TOKENS } from '@/components/ui/PixelFX'
import { grillaPara, letrasEnGrilla } from '@/lib/game/presentacion'

// ─── Grilla de cubos con oleaje ─────────────────────────────────────────────
// Una letra por cubo. Una ola cruza la grilla en diagonal y gira cada cubo un
// cuarto de vuelta: la cara de adelante (con la letra vieja) se va de costado y
// entra la de al lado con la letra nueva. La 1.ª ola escribe la pregunta; la
// 2.ª la borra y escribe la respuesta. Los cubos sin letra quedan de alambre.
// Tinta, fondo y bandas de color salen de los tokens del tema.

// Lento a propósito: cada cubo tarda 1,6 s en girar y después queda 4 s quieto para leer.
export const OLA = { quieto: 600, cruce: 2400, giro: 1600, pausa: 4200 }
const inicioOla = (n: number) => OLA.quieto + n * (OLA.cruce + OLA.giro + OLA.pausa)
/** Lo que dura la escena entera (2 olas). */
export const duracionCubos = () => inicioOla(2) + 400
/** Cuándo terminó de escribirse la respuesta (para mostrar el detalle). */
export const respuestaLista = () => inicioOla(1) + OLA.cruce + OLA.giro

// En reposo el cubo queda de frente (se lee la letra derecha); solo se
// inclina mientras pasa la ola, para que se vea que es un cubo.
const INCLINA_X = -0.38
const INCLINA_Y = 0.22
type V3 = [number, number, number]
const VERTICES: V3[] = [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]]
const ARISTAS = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]]
// Caras: [arriba-izq, arriba-der, abajo-izq] para apoyar la letra, el contorno y la normal.
interface Cara { o: number; u: number; v: number; borde: number[]; n: V3 }
const FRENTE: Cara = { o: 4, u: 5, v: 6, borde: [4, 5, 7, 6], n: [0, 0, 1] }
// La que entra de frente después del cuarto de vuelta.
const COSTADO: Cara = { o: 0, u: 4, v: 2, borde: [0, 4, 6, 2], n: [-1, 0, 0] }
const CARAS: Cara[] = [
  FRENTE, COSTADO,
  { o: 1, u: 0, v: 3, borde: [1, 0, 2, 3], n: [0, 0, -1] },
  { o: 5, u: 1, v: 7, borde: [5, 1, 3, 7], n: [1, 0, 0] },
  { o: 0, u: 1, v: 4, borde: [0, 1, 5, 4], n: [0, -1, 0] },
  { o: 6, u: 7, v: 2, borde: [6, 7, 3, 2], n: [0, 1, 0] },
]
// Suave al arrancar y al frenar.
const easeInOut = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2

function rotar([x, y, z]: V3, ay: number, ax: number): V3 {
  const cy = Math.cos(ay), sy = Math.sin(ay)
  const x1 = x * cy + z * sy
  const z1 = -x * sy + z * cy
  const cx = Math.cos(ax), sx = Math.sin(ax)
  return [x1, y * cx - z1 * sx, y * sx + z1 * cx]
}

export default function CubosOla({ pregunta, respuesta, reduced }: { pregunta: string[]; respuesta: string[]; reduced: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!wrap || !canvas || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)

    const { cols, filas } = grillaPara(pregunta, respuesta)
    const textos = [
      Array.from({ length: filas }, () => Array<string>(cols).fill('')),
      letrasEnGrilla(pregunta, cols, filas),
      letrasEnGrilla(respuesta, cols, filas),
    ]

    const root = getComputedStyle(document.documentElement)
    const tok = (n: string) => `hsl(${root.getPropertyValue(n).trim()})`
    const ink = tok('--tx')
    const fondo = tok('--surface')
    const bandas = BAND_TOKENS.map(tok)
    const jersey = getComputedStyle(canvas).getPropertyValue('--font-jersey').trim() || 'monospace'

    let celda = 0, w = 0, h = 0
    const medir = () => {
      celda = Math.max(20, Math.min(wrap.clientWidth / cols, (window.innerHeight * 0.58) / filas))
      w = Math.round(celda * cols)
      h = Math.round(celda * filas)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
    }
    medir()

    const cubo = (cx: number, cy: number, giro: number, antes: string, despues: string, color: string) => {
      const lado = celda * 0.36
      const ola = Math.sin(giro * Math.PI) // 0 en reposo, 1 en la mitad del giro
      const ay = giro * (Math.PI / 2) + ola * INCLINA_Y
      const ax = ola * INCLINA_X // cabeceo de la ola
      const p = VERTICES.map((v) => {
        const [x, y, z] = rotar(v, ay, ax)
        const f = 1 + z * 0.07 // un poquito de perspectiva
        return [cx + x * lado * f, cy + y * lado * f] as const
      })
      const lleno = !!(antes || despues)
      if (lleno) {
        // Caras visibles de atrás hacia adelante: fondo opaco y, si toca, su letra.
        const vis = CARAS.map((c) => ({ c, nz: rotar(c.n, ay, ax)[2] })).filter((x) => x.nz > 0).sort((a, b) => a.nz - b.nz)
        for (const { c, nz } of vis) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          ctx.globalAlpha = 1
          ctx.fillStyle = fondo
          ctx.beginPath()
          c.borde.forEach((i, k) => (k ? ctx.lineTo(p[i][0], p[i][1]) : ctx.moveTo(p[i][0], p[i][1])))
          ctx.closePath()
          ctx.fill()
          const letra = c === FRENTE ? antes : c === COSTADO ? despues : ''
          if (!letra) continue
          // La letra apoyada en la cara: el cuadrado 0..100 va a sus 3 esquinas.
          const [ox, oy] = p[c.o], [ux, uy] = p[c.u], [vx, vy] = p[c.v]
          ctx.setTransform(dpr * (ux - ox) / 100, dpr * (uy - oy) / 100, dpr * (vx - ox) / 100, dpr * (vy - oy) / 100, dpr * ox, dpr * oy)
          ctx.globalAlpha = Math.min(1, 0.2 + nz * 1.1)
          ctx.fillStyle = color
          ctx.font = `400 92px ${jersey}, monospace`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(letra, 50, 56)
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalAlpha = lleno ? 0.95 : 0.22
      ctx.strokeStyle = ink
      ctx.lineWidth = Math.max(1, celda * (lleno ? 0.03 : 0.022))
      ctx.beginPath()
      for (const [i, j] of ARISTAS) { ctx.moveTo(p[i][0], p[i][1]); ctx.lineTo(p[j][0], p[j][1]) }
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    const t0 = performance.now()
    let raf = 0
    const cuadro = (now: number) => {
      const t = now - t0
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (let r = 0; r < filas; r++) {
        // Las franjas de color del título, una por renglón con letras (sin las más oscuras del final).
        const color = bandas[Math.min(2, Math.max(0, r - 1))]
        for (let c = 0; c < cols; c++) {
          // Posición del cubo en el frente de la ola (diagonal, de arriba a la izquierda).
          const d = (c / (cols - 1) + r / (filas - 1)) / 2
          let estado = 0
          let giro = 0
          for (let o = 0; o < 2; o++) {
            const u = (t - inicioOla(o) - d * OLA.cruce) / OLA.giro
            if (u >= 1) { estado = o + 1; continue }
            if (u > 0 && !reduced) giro = easeInOut(u)
            else if (u > 0) estado = o + 1
            break
          }
          // Girando: adelante la letra de antes, en el costado la que entra.
          const antes = textos[estado][r][c]
          const despues = giro > 0 ? textos[Math.min(2, estado + 1)][r][c] : ''
          cubo((c + 0.5) * celda, (r + 0.5) * celda, giro, antes, despues, color)
        }
      }
      raf = requestAnimationFrame(cuadro)
    }
    raf = requestAnimationFrame(cuadro)
    const ro = new ResizeObserver(medir)
    ro.observe(wrap)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [pregunta, respuesta, reduced])

  return (
    <div ref={wrapRef} className="flex justify-center" style={{ width: 'min(1000px, 94vw)' }}>
      <canvas ref={canvasRef} role="img" aria-label={`${pregunta.join(' ')} ${respuesta.join(' ')}`} style={{ display: 'block' }} />
    </div>
  )
}
