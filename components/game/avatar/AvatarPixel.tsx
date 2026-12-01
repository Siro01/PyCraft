'use client'

import { memo, type CSSProperties } from 'react'
import { colorDe, colorHex } from '@/lib/game/cartas/paleta'
import { AVATAR, avatarVacioDibujo, type AvatarDatos } from '@/lib/game/avatar/avatar'
import { animacionEfectiva } from '@/lib/game/avatar/animaciones'
import PixelArte from '@/components/game/area/PixelArte'

// El avatar del alumno, con su animación. Las animaciones viven en
// globals.css (.avatar-anim-*): por pasos y quietas con "menos movimiento".
// La luz del aura, las chispas y la órbita salen de la paleta fija de las
// cartas (como el dibujo), así se ven igual en los 3 temas.

const LUZ = colorHex(colorDe('ambar', 2)) ?? undefined
const CHISPA = colorHex(colorDe('celeste', 2)) ?? undefined

interface Props {
  avatar: AvatarDatos | null | undefined
  /** Lado en px. */
  size?: number
  /** Forzar una animación (vista previa de la tienda o del editor). */
  animacion?: string
  /** false = siempre quieto. */
  animado?: boolean
  /** Con avatar vacío: un cuadrito punteado en vez de nada. */
  placeholder?: boolean
  title?: string
  style?: CSSProperties
}

function AvatarPixel({ avatar, size = 24, animacion, animado = true, placeholder = false, title, style }: Props) {
  if (avatarVacioDibujo(avatar)) {
    if (!placeholder) return null
    return (
      <span aria-hidden title={title} style={{ display: 'inline-block', width: size, height: size, flexShrink: 0, border: '2px dashed hsl(var(--tx3))', boxSizing: 'border-box', ...style }} />
    )
  }
  const a = avatar!
  const anim = animado ? animacionEfectiva(animacion ?? a.animacion, !!a.cuadro2) : 'quieto'
  const vars = {
    width: size, height: size,
    ['--apx' as string]: `${size / AVATAR.w}px`,
    ['--avatar-luz' as string]: LUZ,
    ['--avatar-chispa' as string]: CHISPA,
    ...style,
  } as CSSProperties

  return (
    <span className={`avatar-pix avatar-anim-${anim}`} style={vars} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} title={title}>
      <span className="avatar-cuerpo">
        <span className="avatar-c1"><PixelArte p={a.pixeles} w={AVATAR.w} h={AVATAR.h} /></span>
        {anim === 'parpadeo' && a.cuadro2 && <span className="avatar-c2"><PixelArte p={a.cuadro2} w={AVATAR.w} h={AVATAR.h} /></span>}
      </span>
      {anim === 'chispas' && <><i className="avatar-chispa" /><i className="avatar-chispa" /><i className="avatar-chispa" /></>}
      {anim === 'orbita' && <span className="avatar-orbita"><i /></span>}
    </span>
  )
}

export default memo(AvatarPixel)
