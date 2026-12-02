'use client'

import { useEffect } from 'react'
import { COLORES, REGLAS, resolverRonda, type Carta, type Color } from '@/lib/game/cartas/reglas'
import { IconoColor } from './CartaPixel'
import { CirculoVentajas } from './ArenaCartas'

// ─── Las reglas de la pelea, en una tarjeta ─────────────────────────────────
// Se abre con el "?" de la arena. Tres reglas y un ejemplo que se calcula con
// el mismo árbitro (resolverRonda), así nunca dice algo distinto de lo que
// pasa en la pelea aunque cambien los números de REGLAS.

const jersey = 'var(--font-jersey), monospace'
const vt = 'var(--font-text), monospace'

const carta = (poder: number, color: Color): Carta => ({ id: 0, nombre: '', tipo: '', poder, rareza: 'comun', color, extra: null })

/** Una carta reducida a lo que decide la ronda: su color y su poder. */
function Ficha({ color, poder, extra, gana }: { color: Color; poder: number; extra: number; gana: boolean }) {
  return (
    <span className="flex flex-col items-center gap-1">
      <span className="flex items-center gap-2" style={{ padding: '4px 8px', border: `2px ${gana ? 'solid' : 'dashed'} hsl(var(--tx))` }}>
        <IconoColor color={color} size={22} />
        <span style={{ fontFamily: jersey, fontSize: 30, lineHeight: 1 }}>{poder}</span>
        {extra > 0 && (
          <span style={{ fontFamily: jersey, fontSize: 20, lineHeight: 1, padding: '1px 5px', background: 'hsl(var(--accent))', color: 'var(--on-accent, hsl(var(--bg)))' }}>+{extra}</span>
        )}
      </span>
      <span style={{ fontFamily: vt, fontSize: 14, color: 'hsl(var(--tx2))' }}>{color}</span>
    </span>
  )
}

/** Un choque de ejemplo: las dos fichas, el total de cada una y quién gana. */
function Ejemplo({ a, b }: { a: Carta; b: Carta }) {
  const r = resolverRonda(a, b)
  const signo = r.poderA > r.poderB ? '>' : r.poderA < r.poderB ? '<' : '='
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Ficha color={a.color} poder={a.poder} extra={r.ventaja === 'a' ? REGLAS.ventaja : 0} gana={r.ganador === 'a'} />
      <span style={{ fontFamily: jersey, fontSize: 30, lineHeight: 1 }} aria-label={`${r.poderA} contra ${r.poderB}`}>
        {r.poderA} {signo} {r.poderB}
      </span>
      <Ficha color={b.color} poder={b.poder} extra={r.ventaja === 'b' ? REGLAS.ventaja : 0} gana={r.ganador === 'b'} />
    </div>
  )
}

function Regla({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span style={{ fontFamily: jersey, fontSize: 28, lineHeight: 0.9, minWidth: '1ch' }}>{n}</span>
      <div className="flex flex-col gap-2" style={{ fontFamily: vt, fontSize: 17, lineHeight: 1.3 }}>{children}</div>
    </li>
  )
}

export default function ReglasPelea({ onCerrar }: { onCerrar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])

  // Ejemplo: la más débil tiene el color que le gana a la otra.
  const debil = carta(5, COLORES[0])
  const fuerte = carta(6, COLORES[1])

  return (
    <div
      role="dialog" aria-modal="true" aria-label="Reglas de la pelea" onClick={onCerrar}
      style={{ position: 'absolute', inset: 0, zIndex: 7, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: 12, background: 'hsl(var(--bg) / 0.88)', overflowY: 'auto' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ position: 'relative', maxWidth: 460, width: '100%', background: 'hsl(var(--bg))', color: 'hsl(var(--tx))', border: '2px solid hsl(var(--tx))', boxShadow: '4px 4px 0 hsl(var(--tx))', padding: '14px 18px 18px' }}
      >
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <span style={{ fontFamily: jersey, fontSize: 32, lineHeight: 1 }}>REGLAS</span>
          <button type="button" className="sys-tool sys-tool--icono" onClick={onCerrar} aria-label="Cerrar las reglas">✕</button>
        </div>

        <ol className="flex flex-col gap-4" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          <Regla n={1}><span>Gana la carta con <b>más poder</b>.</span></Regla>
          <Regla n={2}>
            <span>Si tu color le gana al del rival, tu carta suma <b>+{REGLAS.ventaja}</b> en esa ronda.</span>
            <CirculoVentajas activo={null} size={20} />
          </Regla>
          <Regla n={3}><span>Se juegan {REGLAS.rondas} rondas. Gana el que gana más rondas.</span></Regla>
        </ol>

        <div className="flex flex-col items-center gap-2" style={{ marginTop: 16, paddingTop: 14, borderTop: '2px dashed hsl(var(--tx))' }}>
          <span className="label-mono">por eso un {debil.poder} le puede ganar a un {fuerte.poder}</span>
          <Ejemplo a={debil} b={fuerte} />
        </div>
      </div>
    </div>
  )
}
