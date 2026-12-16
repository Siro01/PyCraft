'use client'

import { useEffect, useRef, useState } from 'react'
import type { Tema } from '@/lib/game/presentacion'

// ─── El cilindro de "¿Qué aprendieron?" ─────────────────────────────────────
// Los nombres de los temas escritos alrededor de una esfera de caracteres que
// gira. Frena con suavidad dejando un tema de frente: esa palabra se ilumina en
// todas las filas y abajo aparece su frase. Frena en las `paradas` (3 por
// pasada) y entre una y otra vuelve a girar. Todo con la tinta del tema activo.

export const CILINDRO = { intro: 900, giro: 1900, pausa: 2700 }
/** Lo que dura la escena entera con `n` paradas. */
export const duracionCilindro = (n: number) => CILINDRO.intro + n * (CILINDRO.giro + CILINDRO.pausa) + 200

const FILAS = 13
const VUELTAS = 1.25 // vueltas completas mínimas entre una parada y la otra
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const TAU = Math.PI * 2

export default function CilindroTemas({ temas, paradas, reduced }: { temas: Tema[]; paradas: Tema[]; reduced: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [parada, setParada] = useState<{ i: number; visible: boolean }>({ i: -1, visible: false })

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!wrap || !canvas || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const css = getComputedStyle(canvas)
    const root = getComputedStyle(document.documentElement)
    const ink = `hsl(${root.getPropertyValue('--tx').trim()})`
    const acento = `hsl(${root.getPropertyValue('--accent').trim() || root.getPropertyValue('--tx').trim()})`
    const familia = css.getPropertyValue('--font-mono').trim() || 'monospace'

    // El anillo de texto: los nombres separados por " · ", repetido hasta dar la vuelta.
    const base: { ch: string; tema: number }[] = []
    temas.forEach((t, k) => {
      for (const ch of t.nombre) base.push({ ch, tema: k })
      for (const ch of ' · ') base.push({ ch, tema: -1 })
    })

    let w = 0, h = 0, R = 0, fs = 0
    let anillo: { ch: string; tema: number }[] = []
    let paso = 0
    // Ángulo del centro de cada tema (su primera aparición en el anillo).
    let centro: number[] = []
    const medir = () => {
      w = wrap.clientWidth
      h = Math.round(Math.min(w * 0.6, window.innerHeight * 0.44))
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.height = `${h}px`
      R = Math.min(w * 0.4, h * 0.62)
      fs = (h * 0.92 / FILAS) * 0.8
      const necesarios = (TAU * R) / (fs * 0.66)
      const k = Math.max(1, Math.round(necesarios / base.length))
      anillo = Array.from({ length: k }, () => base).flat()
      paso = TAU / anillo.length
      centro = temas.map((_, t) => {
        const idx = anillo.findIndex((c) => c.tema === t)
        const largo = temas[t].nombre.length
        return (idx + (largo - 1) / 2) * paso
      })
    }
    medir()

    // Las rotaciones donde frena: cada una deja el centro de su tema de frente (ángulo 0).
    const indiceDe = (p: Tema) => Math.max(0, temas.findIndex((t) => t.nombre === p.nombre))
    const rotIntro = 0.9 // cuánto gira despacio mientras aparece el título
    const objetivos: number[] = []
    const desde: number[] = []
    let actual = rotIntro
    for (const p of paradas) {
      const meta = -centro[indiceDe(p)]
      let r = meta + Math.ceil((actual + TAU * VUELTAS - meta) / TAU) * TAU
      if (reduced) r = meta + Math.ceil((actual - meta) / TAU) * TAU
      desde.push(actual)
      objetivos.push(r)
      actual = r
    }

    const dibujar = (rot: number, foco: number, tema: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.font = `700 ${fs}px ${familia}, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const cx = w / 2
      const cy = h / 2
      // Dos pasadas: primero la cara de atrás (espejada y tenue), después la de adelante.
      for (const frente of [false, true]) {
        for (let f = 0; f < FILAS; f++) {
          const y = -1 + (2 * f + 1) / FILAS
          const r = R * Math.sqrt(Math.max(0.04, 1 - (y * 0.94) ** 2))
          const s = 0.5 + 0.5 * (r / R)
          const py = cy + y * h * 0.46
          for (let i = 0; i < anillo.length; i++) {
            const c = anillo[i]
            if (c.ch === ' ') continue
            const a = i * paso + rot
            const prof = Math.cos(a)
            if ((prof > 0) !== frente) continue
            const px = cx + r * Math.sin(a)
            const esTema = foco > 0 && c.tema === tema && prof > 0.55
            let alpha = frente ? 0.28 + 0.72 * prof : 0.08 + 0.16 * -prof
            if (foco > 0 && !esTema) alpha *= 1 - 0.62 * foco
            ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
            ctx.fillStyle = esTema ? acento : ink
            const sx = (frente ? Math.max(0.06, prof) : Math.min(-0.06, prof)) * s
            ctx.setTransform(dpr * sx, 0, 0, dpr * s, dpr * px, dpr * py)
            ctx.fillText(c.ch, 0, 0)
          }
        }
      }
      ctx.globalAlpha = 1
    }

    const t0 = performance.now()
    let raf = 0
    let ultima = ''
    const avisar = (i: number, visible: boolean) => {
      const clave = `${i}:${visible}`
      if (clave === ultima) return
      ultima = clave
      setParada({ i, visible })
    }
    const cuadro = (now: number) => {
      const t = now - t0
      let rot = 0
      let foco = 0
      let tema = -1
      if (t < CILINDRO.intro) {
        rot = reduced ? rotIntro : rotIntro * easeOut(t / CILINDRO.intro)
        avisar(-1, false)
      } else {
        const tt = t - CILINDRO.intro
        const tramo = CILINDRO.giro + CILINDRO.pausa
        const j = Math.min(paradas.length - 1, Math.floor(tt / tramo))
        const enTramo = tt - j * tramo
        tema = indiceDe(paradas[j])
        if (enTramo < CILINDRO.giro && !reduced) {
          rot = desde[j] + (objetivos[j] - desde[j]) * easeOut(enTramo / CILINDRO.giro)
          // El foco del tema anterior se apaga al arrancar el giro.
          avisar(j, false)
        } else {
          rot = objetivos[j]
          const enPausa = reduced ? CILINDRO.pausa : enTramo - CILINDRO.giro
          foco = reduced ? 1 : easeInOut(Math.min(1, enPausa / 450))
          // Antes del próximo giro, el foco se apaga.
          const resto = CILINDRO.pausa - (enTramo - CILINDRO.giro)
          if (!reduced && j < paradas.length - 1 && resto < 350) foco *= Math.max(0, resto / 350)
          avisar(j, !(j < paradas.length - 1 && resto < 350))
        }
      }
      dibujar(rot, foco, tema)
      raf = requestAnimationFrame(cuadro)
    }
    raf = requestAnimationFrame(cuadro)

    const ro = new ResizeObserver(() => medir())
    ro.observe(wrap)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [temas, paradas, reduced])

  const actual = parada.i >= 0 ? paradas[parada.i] : null
  return (
    <div ref={wrapRef} style={{ width: 'min(920px, 94vw)' }}>
      <canvas ref={canvasRef} aria-hidden style={{ width: '100%', display: 'block' }} />
      <p
        aria-live="polite"
        style={{
          minHeight: '2.6em', margin: '6px auto 0', maxWidth: '36ch', textWrap: 'balance',
          fontSize: 'clamp(1.05rem, 2.5vw, 1.7rem)', lineHeight: 1.2, color: 'hsl(var(--tx))',
          opacity: parada.visible ? 1 : 0, transform: parada.visible ? 'none' : 'translateY(6px)',
          transition: reduced ? 'none' : 'opacity 0.45s ease, transform 0.45s ease',
        }}
      >
        {actual?.texto ?? ''}
      </p>
    </div>
  )
}
