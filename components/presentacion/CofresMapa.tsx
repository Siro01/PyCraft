'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { bandedGradient } from '@/components/ui/PixelFX'
import { codigosCofre, enRecuadros, type CofreMapa } from '@/lib/game/presentacion'

// ─── El mapa de los cofres secretos ─────────────────────────────────────────
// Inspirado en un afiche de recuadros de texto: cada cofre secreto arma su
// grupo en una esquina (acto, lo que tenía adentro partido en recuadros y un
// recuadro apilado por cada vez que alguien lo abrió). Los grupos se conectan
// entre sí y con el recuadro del centro (el total) con líneas rectas en ángulo.
// Se diseña en un plano fijo de 1000×600 y se escala al ancho de la pantalla.

const W = 1000
const H = 600
const CENTRO = { x: 370, y: 222, w: 260, h: 156 }
const FUENTE = 17
const CH = 10.25 // ancho de una letra de JetBrains Mono a 17px
const ALTO = 30
const FILA = 36
const GRILLA = { cols: 3, max: 12, escalon: 10 } // códigos de a 3 por fila, cada fila un poco corrida
const MARGEN = 12

const T = {
  inicio: 500,
  grupo: 2300, // entre un cofre y el siguiente
  recuadro: 180, // entre recuadros de un mismo cofre
  apilado: 90, // entre recuadros apilados
  linea: 700, // lo que tarda en dibujarse una línea
  centro: 700, // lo que tarda en armarse el recuadro del centro
  cuenta: 1400, // lo que tarda el número en llegar al total
  quieto: 6500,
}

interface Caja { x: number; y: number; texto: string; t: number; tipo: 'acto' | 'texto' | 'codigo' }
interface Linea { puntos: [number, number][]; t: number }

const ORIGENES = [
  { x: 30, y: 28, lado: 1 },
  { x: 970, y: 28, lado: -1 },
  { x: 30, y: 326, lado: 1 },
  { x: 970, y: 326, lado: -1 },
]

const anchoDe = (texto: string, ch = CH) => Math.round(texto.length * ch + 20)

/** Los recuadros de un cofre: en las esquinas de la derecha se alinean al borde derecho. */
function grupo(c: CofreMapa, i: number) {
  const o = ORIGENES[i % ORIGENES.length]
  const t0 = T.inicio + i * T.grupo
  const cajas: Caja[] = []
  const filas: { izq: number; der: number; y: number }[] = []
  let t = t0
  const fila = (textos: string[], y: number, tipo: Caja['tipo']) => {
    const anchos = textos.map((x) => anchoDe(x))
    const total = anchos.reduce((a, b) => a + b, 0) - (textos.length - 1) * 2
    const izq = o.lado === 1 ? o.x : o.x - total
    let x = izq
    textos.forEach((texto, k) => {
      cajas.push({ x, y, texto, t, tipo })
      x += anchos[k] - 2 // los bordes se pisan, como en el afiche
      t += T.recuadro
    })
    filas.push({ izq, der: izq + total, y })
  }
  fila([c.acto, c.tema], o.y, 'acto')
  fila(enRecuadros(c.contenido.toLowerCase(), 9), o.y + FILA, 'texto')
  fila(['cofre secreto', c.abiertos === null ? '¿?' : `×${c.abiertos}`], o.y + FILA * 2, 'texto')

  // Un recuadro por cada hallazgo, en una grilla de códigos que se escalona hacia el centro.
  const codigos = c.abiertos ? codigosCofre(i + 1, c.abiertos) : []
  const visibles = codigos.length > GRILLA.max ? [...codigos.slice(0, GRILLA.max - 1), `+${codigos.length - GRILLA.max + 1}`] : codigos
  const ac = anchoDe('000000', CH * 0.88)
  const anchoGrilla = GRILLA.cols * (ac - 2)
  const gx = o.lado === 1 ? o.x + 24 : o.x - 24 - anchoGrilla
  const gy = o.y + FILA * 3 + 10
  const apiladas: Caja[] = visibles.map((texto, k) => {
    const fila = Math.floor(k / GRILLA.cols), col = k % GRILLA.cols
    return { x: gx + col * (ac - 2) + o.lado * fila * GRILLA.escalon, y: gy + fila * (ALTO - 2), texto, t: t + k * T.apilado, tipo: 'codigo' }
  })
  t += visibles.length * T.apilado
  const filasGrilla = Math.ceil(visibles.length / GRILLA.cols)
  const abajo = filasGrilla ? gy + filasGrilla * (ALTO - 2) : filas[2].y + ALTO

  // Línea al recuadro del centro: sale de la fila de códigos más cercana (o de la última fila), recta y en ángulo.
  const k0 = filasGrilla === 0 ? -1 : o.y < CENTRO.y ? filasGrilla - 1 : 0
  const desde: [number, number] = k0 >= 0
    ? [o.lado === 1 ? gx + anchoGrilla + k0 * GRILLA.escalon : gx - k0 * GRILLA.escalon, gy + k0 * (ALTO - 2) + ALTO / 2]
    : [o.lado === 1 ? filas[2].der : filas[2].izq, filas[2].y + ALTO / 2]
  const borde = o.lado === 1 ? CENTRO.x : CENTRO.x + CENTRO.w
  const dentro = desde[1] > CENTRO.y + 14 && desde[1] < CENTRO.y + CENTRO.h - 14
  const alCentro: [number, number][] = dentro
    ? [desde, [borde, desde[1]]]
    : (() => {
        const x = o.lado === 1 ? CENTRO.x + 46 : CENTRO.x + CENTRO.w - 46
        const y = desde[1] < CENTRO.y ? CENTRO.y : CENTRO.y + CENTRO.h
        return [desde, [x, desde[1]], [x, y]]
      })()
  return { cajas, apiladas, filas, o, abajo, alCentro: { puntos: alCentro, t } as Linea, fin: t + T.linea }
}

function guion(cofres: CofreMapa[]) {
  const grupos = cofres.map(grupo)
  // Los cofres se conectan entre sí: arriba y abajo por la fila del acto, a los costados por el borde.
  const entre: Linea[] = []
  const unir = (a: number, b: number) => {
    const ga = grupos[a], gb = grupos[b]
    if (!ga || !gb) return
    const t = Math.max(ga.fin, gb.fin) - T.linea
    if (ga.o.y === gb.o.y && ga.o.y < CENTRO.y) {
      // Los de arriba: de la fila del acto de uno a la del otro.
      const y = ga.filas[0].y + ALTO / 2
      entre.push({ puntos: [[ga.filas[0].der, y], [gb.filas[0].izq, y]], t })
    } else if (ga.o.y === gb.o.y) {
      // Los de abajo: por el borde de abajo, para no cruzar el centro.
      const y = H - MARGEN
      const xa = ga.o.x + 60, xb = gb.o.x - 60
      entre.push({ puntos: [[xa, ga.abajo], [xa, y], [xb, y], [xb, gb.abajo]], t })
    } else {
      // Mismo costado: por afuera, desde la fila de "cofre secreto" de arriba a la del acto de abajo.
      const x = ga.o.lado === 1 ? MARGEN : W - MARGEN
      const lado = ga.o.lado === 1 ? 'izq' : 'der'
      const y1 = ga.filas[2].y + ALTO / 2
      const y2 = gb.filas[0].y + ALTO / 2
      entre.push({ puntos: [[ga.filas[2][lado], y1], [x, y1], [x, y2], [gb.filas[0][lado], y2]], t })
    }
  }
  unir(0, 1); unir(0, 2); unir(1, 3); unir(2, 3)
  // El recuadro del centro se arma primero (vacío); el número cuenta cuando ya están todos los cofres.
  const tCentro = 0
  const tCuenta = Math.max(...grupos.map((g) => g.fin), T.inicio) + 300
  return { grupos, entre, tCentro, tCuenta, fin: tCuenta + T.cuenta + T.quieto }
}

export function duracionCofres(cofres: CofreMapa[]) {
  return Math.round(guion(cofres).fin)
}

export default function CofresMapa({ total, cofres, reduced }: { total: number; cofres: CofreMapa[]; reduced: boolean }) {
  const g = guion(cofres)
  const [t, setT] = useState(reduced ? Number.MAX_SAFE_INTEGER : 0)
  const caja = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(1)

  useEffect(() => {
    if (reduced) return
    const t0 = performance.now()
    const id = setInterval(() => setT(performance.now() - t0), 40)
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

  const kCentro = Math.max(0, Math.min(1, (t - g.tCentro) / T.centro))
  const kCuenta = Math.max(0, Math.min(1, (t - g.tCuenta) / T.cuenta))
  const numero = Math.round(total * (1 - Math.pow(1 - kCuenta, 3)))
  const lineas = [...g.entre, ...g.grupos.map((gr) => gr.alCentro)]

  return (
    <div ref={caja} style={{ width: 'min(1120px, 96vw, 150vh)', aspectRatio: `${W} / ${H}`, position: 'relative' }}>
      <div aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${escala})`, transformOrigin: '0 0' }}>
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          {lineas.map((l, i) => {
            const k = Math.max(0, Math.min(1, (t - l.t) / T.linea))
            if (k === 0) return null
            return (
              <polyline key={i} points={l.puntos.map((p) => p.join(',')).join(' ')} fill="none" pathLength={1}
                stroke="hsl(var(--tx2))" strokeWidth={1.5} strokeDasharray={`${k} 1`} shapeRendering="crispEdges" />
            )
          })}
        </svg>

        {g.grupos.flatMap((gr, i) => [...gr.cajas, ...gr.apiladas].map((c, k) => (
          t >= c.t && <Recuadro key={`${i}-${k}`} c={c} />
        )))}

        {/* El total, en un recuadro doble que se arma de izquierda a derecha. */}
        {kCentro > 0 && (
          <div className="pres-recuadro" style={{
            position: 'absolute', left: CENTRO.x, top: CENTRO.y, width: CENTRO.w, height: CENTRO.h,
            border: '2px solid hsl(var(--tx))', outline: '1.5px solid hsl(var(--tx2))', outlineOffset: 5,
            background: 'hsl(var(--bg))', boxShadow: '8px 8px 0 hsl(var(--tx) / 0.18)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', animationDuration: '0.6s',
          }}>
            <span className="wallpaper-title" style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: 104, lineHeight: 0.85, backgroundImage: bandedGradient(), WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(3px 3px 0 hsl(var(--tx) / 0.16))' }}>
              {kCuenta > 0 ? numero : '?'}
            </span>
            {kCuenta > 0 && <span className="pres-aparece" style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 16, color: 'hsl(var(--tx2))', textAlign: 'center', lineHeight: 1.3, marginTop: 8, animationDelay: `${T.cuenta * 0.5}ms` }}>
              cofres secretos encontrados
            </span>}
          </div>
        )}
      </div>
      <p className="sr-only">
        {total} cofres secretos encontrados: {cofres.map((c) => `${c.contenido} (${c.acto})${c.abiertos !== null ? `, ${c.abiertos} veces` : ''}`).join('; ')}.
      </p>
    </div>
  )
}

function Recuadro({ c }: { c: Caja }) {
  const codigo = c.tipo === 'codigo'
  const s: CSSProperties = {
    position: 'absolute', left: c.x, top: c.y,
    width: codigo ? anchoDe('000000', CH * 0.88) : anchoDe(c.texto), height: ALTO,
    border: `${c.tipo === 'acto' ? 2 : 1.5}px solid hsl(var(--tx))`, background: 'hsl(var(--bg))',
    color: c.tipo === 'acto' ? 'hsl(var(--accent))' : 'hsl(var(--tx))',
    fontFamily: 'var(--font-mono), monospace', fontSize: codigo ? FUENTE * 0.88 : FUENTE,
    fontWeight: c.tipo === 'acto' ? 700 : 400,
    lineHeight: `${ALTO - 4}px`, padding: '0 10px', whiteSpace: 'pre', fontVariantLigatures: 'none',
  }
  return <div className="pres-recuadro" style={s}>{c.texto}</div>
}
