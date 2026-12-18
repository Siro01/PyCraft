'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import BossSprite from '@/components/game/BossSprite'
import ArchitectCanvas from '@/components/game/architect/ArchitectCanvas'
import { BOSSES } from '@/lib/game/bosses'
import { REVERSO } from '@/lib/game/cartas/paleta'

// ─── Los jefes vencidos, en cartas ──────────────────────────────────────────
// Las cartas arrancan boca abajo, con el dorso de PyCraft del área de trabajo
// (borde y rombos) pero pintado con los colores del tema de la presentación.
// De a una, la carta se da vuelta mientras crece al centro, muestra al jefe y
// el tema que aprendieron con él, y vuelve a su lugar boca arriba.
// Plano fijo de 1000×600, escalado al ancho de la pantalla.

const W = 1000
const H = 600
const CARTA = { w: 104, h: 143 } // 16:22, como las cartas del proyecto
const GRANDE = { w: 330, h: 454 }
const POR_FILA = 7
const HUECO = 22

const T = {
  inicio: 900,
  crece: 900, // se da vuelta mientras crece (y vuelve)
  mira: 2400, // lo que queda grande para leer
  quieto: 4000, // al final, todas boca arriba
}
const POR_CARTA = T.crece + T.mira + T.crece

export function duracionCartas(n: number) {
  return T.inicio + n * POR_CARTA + T.quieto
}

function lugar(i: number, n: number) {
  const filas = Math.ceil(n / POR_FILA)
  const fila = Math.floor(i / POR_FILA)
  const enFila = Math.min(POR_FILA, n - fila * POR_FILA)
  const ancho = enFila * CARTA.w + (enFila - 1) * HUECO
  const alto = filas * CARTA.h + (filas - 1) * HUECO * 1.4
  return {
    x: (W - ancho) / 2 + (i % POR_FILA) * (CARTA.w + HUECO),
    y: (H - alto) / 2 + fila * (CARTA.h + HUECO * 1.4),
  }
}

export default function CartasJefes({ jefes, reduced }: { jefes: string[]; reduced: boolean }) {
  const [t, setT] = useState(reduced ? Number.MAX_SAFE_INTEGER : 0)
  const caja = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(1)

  useEffect(() => {
    if (reduced) return
    const t0 = performance.now()
    const id = setInterval(() => setT(performance.now() - t0), 50)
    return () => clearInterval(id)
  }, [reduced])

  useEffect(() => {
    const el = caja.current
    if (!el) return
    const medir = () => setEscala(el.clientWidth / W)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const lista = jefes.map((id) => BOSSES.find((b) => b.id === id)).filter((b): b is NonNullable<typeof b> => !!b)
  const n = lista.length
  const k = Math.floor((t - T.inicio) / POR_CARTA)
  const hayGrande = t >= T.inicio && k < n && (t - T.inicio) % POR_CARTA < POR_CARTA - T.crece
  const curva = 'cubic-bezier(.65,0,.35,1)'

  return (
    <div ref={caja} style={{ width: 'min(1100px, 96vw, 150vh)', aspectRatio: `${W} / ${H}`, position: 'relative' }}>
      <div aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${escala})`, transformOrigin: '0 0' }}>
        {lista.map((b, i) => {
          const a = T.inicio + i * POR_CARTA
          const grande = t >= a && t < a + POR_CARTA - T.crece
          // Volteo plano (sin 3D): se angosta mostrando el dorso y se vuelve a
          // abrir mostrando el frente. El 3D con la cara oculta dejaba algunas
          // imágenes en negro según la placa de video.
          const v = Math.min(1, Math.max(0, (t - a) / T.crece))
          const volteada = v >= 0.5
          const ancho = reduced ? 1 : Math.max(0.02, Math.abs(Math.cos(v * Math.PI)))
          const p = lugar(i, n)
          const caja: CSSProperties = grande
            ? { left: (W - GRANDE.w) / 2, top: (H - GRANDE.h) / 2, width: GRANDE.w, height: GRANDE.h, zIndex: 2 }
            : { left: p.x, top: p.y, width: CARTA.w, height: CARTA.h, zIndex: 1 }
          const numero = String(b.classNumber).padStart(2, '0')
          const ir = reduced ? 'none' : `${T.crece}ms ${curva}`
          return (
            <div key={b.id} style={{
              position: 'absolute', ...caja,
              opacity: hayGrande && !grande ? 0.14 : 1,
              transition: reduced ? 'none' : `left ${ir}, top ${ir}, width ${ir}, height ${ir}, opacity ${grande ? 0 : 600}ms ease`, // la que crece aparece entera de una
            }}>
              <div style={{ position: 'absolute', inset: 0, transform: `scaleX(${ancho})` }}>
                <div style={{ ...cara, visibility: volteada ? 'hidden' : 'visible' }}><Dorso /></div>
                {/* El frente está armado desde el principio (oculto mientras se ve el
                    dorso), con el tamaño de la carta grande y achicado: así el dibujo
                    del jefe ya está cargado y crece junto con la carta. */}
                <div style={{ ...cara, visibility: volteada ? 'visible' : 'hidden', background: 'hsl(var(--bg))', border: '2px solid hsl(var(--tx))' }}>
                  <div style={{
                    position: 'absolute', left: 0, top: 0, width: GRANDE.w - 4, height: GRANDE.h - 4,
                    transform: `scale(${grande ? 1 : CARTA.w / GRANDE.w})`, transformOrigin: '0 0',
                    transition: reduced ? 'none' : `transform ${ir}`,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '14px 18px 18px', gap: 10,
                  }}>
                    <div style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono), monospace', fontSize: 14, color: 'hsl(var(--tx3))', letterSpacing: '0.08em' }}>
                      <span>JEFE {numero}</span><span>✕ VENCIDO</span>
                    </div>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
                      {b.id === 'el-arquitecto' ? <CaraArquitecto /> : <BossSprite boss={b} size="lg" animated />}
                    </div>
                    <div style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: 40, lineHeight: 0.95, color: 'hsl(var(--tx))', textAlign: 'center' }}>{b.name}</div>
                    <div style={{ alignSelf: 'stretch', borderTop: '2px solid hsl(var(--tx3))', paddingTop: 10, textAlign: 'center' }}>
                      <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 13, color: 'hsl(var(--tx3))', letterSpacing: '0.08em' }}>APRENDIERON</div>
                      <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 19, color: 'hsl(var(--accent))', marginTop: 4, lineHeight: 1.25 }}>{b.topic}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <p className="sr-only">
        Jefes vencidos: {lista.map((b) => `${b.name} (${b.topic})`).join('; ')}.
      </p>
    </div>
  )
}

/** El Arquitecto en su carta: la cara ASCII con la tinta del tema, sin fondo
 *  propio, del alto que entra en la carta y con su glitch (las tiras corridas
 *  del dibujo y, cada tanto, un corte de toda la cara). */
function CaraArquitecto() {
  const [tinta, setTinta] = useState<string | null>(null)
  useEffect(() => {
    const tx = getComputedStyle(document.documentElement).getPropertyValue('--tx').trim()
    setTinta(tx ? `hsl(${tx})` : '#BFE9FF')
  }, [])
  if (!tinta) return null
  return (
    <div className="arq-carta" style={{ width: 196 }}>
      <ArchitectCanvas mode="ascii" color={tinta} bg="transparent" animate glitchy label="El Arquitecto" />
    </div>
  )
}

const cara: CSSProperties = {
  position: 'absolute', inset: 0, overflow: 'hidden', boxShadow: '5px 5px 0 hsl(var(--tx) / 0.2)',
}

/** El dorso de PyCraft (DORSO_PYCRAFT en plantillas-arte.ts) con los colores del tema:
 *  borde en tinta fuerte, un marco más suave y rombos sobre el fondo. */
function Dorso() {
  const rects = useMemo(() => {
    const { w, h } = REVERSO
    const out: { x: number; y: number; c: string }[] = []
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const borde = Math.min(x, y, w - 1 - x, h - 1 - y)
        const mx = Math.min(x, w - 1 - x)
        const my = Math.min(y, h - 1 - y)
        const c = borde === 0 ? '--tx' : borde === 1 ? '--tx3' : (mx + my) % 3 === 0 ? '--tx2' : '--bg'
        out.push({ x, y, c })
      }
    }
    return out
  }, [])
  return (
    <svg viewBox={`0 0 ${REVERSO.w} ${REVERSO.h}`} width="100%" height="100%" preserveAspectRatio="none" shapeRendering="crispEdges" style={{ display: 'block' }}>
      {rects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={1.02} height={1.02} style={{ fill: `hsl(var(${r.c}))` }} />)}
    </svg>
  )
}
