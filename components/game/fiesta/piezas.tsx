'use client'

import type { CSSProperties, ReactNode } from 'react'
import { PixelBitmap, type Bitmap } from '@/components/game/architect/desktop/PixelBitmap'
import AvatarPixel from '@/components/game/avatar/AvatarPixel'
import type { AvatarDatos } from '@/lib/game/avatar/avatar'

// Piezas compartidas de la Fiesta: las formas de las opciones (como en los
// kahoots, pero 1-bit: cada opción se reconoce por su forma y su relleno, no
// por un color), Rodolfo con gorrito y su globo, los papelitos y la carpa.

export const jersey = 'var(--font-jersey), monospace'
export const texto = 'var(--font-text), monospace'

const TRIANGULO: Bitmap = ['...#...', '..###..', '..###..', '.#####.', '.#####.', '#######', '#######']
const ROMBO: Bitmap = ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...']
const CIRCULO: Bitmap = ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..']
const CUADRADO: Bitmap = ['#######', '#######', '#######', '#######', '#######', '#######', '#######']
export const FORMAS = [TRIANGULO, ROMBO, CIRCULO, CUADRADO] as const
export const NOMBRE_FORMA = ['triángulo', 'rombo', 'círculo', 'cuadrado'] as const

/** La forma de la opción i, con la tinta que contrasta con su fondo (ver .fiesta-op--i). */
export function Forma({ i, escala = 4, invertida = false }: { i: number; escala?: number; invertida?: boolean }) {
  const ink = invertida ? 'hsl(var(--tx))' : i === 0 ? 'hsl(var(--bg))' : i === 1 ? 'var(--on-accent)' : 'hsl(var(--tx))'
  return <PixelBitmap rows={FORMAS[i % 4]} scale={escala} ink={ink} title={NOMBRE_FORMA[i % 4]} />
}

export function Opcion({ i, children, onClick, disabled, estado, grande = false }: {
  i: number
  children: ReactNode
  onClick?: () => void
  disabled?: boolean
  estado?: 'elegida' | 'correcta' | 'apagada' | null
  grande?: boolean
}) {
  return (
    <button
      type="button"
      className={`fiesta-op fiesta-op--${i % 4}${estado ? ` fiesta-op--${estado}` : ''}`}
      onClick={onClick}
      disabled={disabled}
      style={{ fontSize: grande ? 'clamp(20px, 2.2vw, 34px)' : 20, minHeight: grande ? 'clamp(64px, 9vh, 110px)' : 64 }}
    >
      <span className="fiesta-op__forma" style={grande ? { width: 'clamp(58px, 6vw, 96px)' } : undefined}>
        <Forma i={i} escala={grande ? 6 : 4} />
      </span>
      <span className="fiesta-op__texto">{children}</span>
    </button>
  )
}

/** Rodolfo, el presentador, con gorrito de fiesta (public/rodolfo/fiesta.gif). */
export function RodolfoFiesta({ size = 120, style }: { size?: number; style?: CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/rodolfo/fiesta.gif" width={size} height={size} alt="Rodolfo, con gorrito de fiesta" style={{ imageRendering: 'pixelated', flexShrink: 0, display: 'block', ...style }} />
}

/** Rodolfo hablando: el cerdito y su globo al lado. */
export function RodolfoDice({ children, size = 120, fontSize = 22 }: { children: ReactNode; size?: number; fontSize?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14 }}>
      <RodolfoFiesta size={size} />
      <div className="fiesta-burbuja fiesta-entra" style={{ fontSize, marginBottom: size * 0.18, maxWidth: 680 }}>{children}</div>
    </div>
  )
}

export function Jugador({ apodo, avatar, size = 32, fontSize = 18, onClick, title, sinSenal = false }: {
  apodo: string; avatar: AvatarDatos | null | undefined; size?: number; fontSize?: number; onClick?: () => void; title?: string
  /** Se le cortó internet: se ve apagado hasta que vuelve. */
  sinSenal?: boolean
}) {
  const clase = `fiesta-jugador fiesta-entra${sinSenal ? ' fiesta-jugador--sin' : ''}`
  const cuerpo = (
    <>
      <AvatarPixel avatar={avatar} size={size} placeholder />
      <span style={{ fontSize, whiteSpace: 'nowrap' }}>{apodo}</span>
    </>
  )
  if (onClick) return <button type="button" className={clase} onClick={onClick} title={title}>{cuerpo}</button>
  return <span className={clase} title={title}>{cuerpo}</span>
}

/** Papelitos de fiesta (se apagan solos con «menos movimiento»). */
export function Confeti({ n = 36 }: { n?: number }) {
  return (
    <div className="fiesta-confeti" aria-hidden>
      {Array.from({ length: n }, (_, i) => {
        const r = (k: number) => ((i * 9301 + k * 49297) % 233280) / 233280
        return (
          <i
            key={i}
            style={{
              left: `${Math.round(r(1) * 100)}%`,
              ['--retraso' as string]: `${(r(2) * 3).toFixed(2)}s`,
              ['--dur' as string]: `${(2.6 + r(3) * 2).toFixed(2)}s`,
              ['--deriva' as string]: `${Math.round((r(4) - 0.5) * 120)}px`,
            } as CSSProperties}
          />
        )
      })}
    </div>
  )
}

export { CARPA_ROWS } from './carpa'

export function puestoTexto(n: number): string {
  return `${n}.º`
}
