// ─── Cómo se mueve el avatar ────────────────────────────────────────────────
// Todas livianas y por pasos (steps()), como el resto de PyCraft. Con
// "menos movimiento" en la PC quedan quietas (ver .avatar-anim-* en globals.css).
// Las gratis se eligen apenas el docente prende "Animaciones"; las demás se
// compran en el Mercader (categoría 'avatar' en lib/game/shop.ts).

import type { HerramientaAvatar } from './avatar'

export interface AnimacionAvatar {
  id: string
  nombre: string
  detalle: string
  /** Ítem del Mercader que la desbloquea (sin esto, es gratis). */
  shopId?: string
  precio?: number
  /** Necesita el segundo dibujo (herramienta "cuadro2"). */
  requiereCuadro2?: boolean
}

export const ANIMACIONES_AVATAR: AnimacionAvatar[] = [
  { id: 'quieto', nombre: 'Quieto', detalle: 'No se mueve.' },
  { id: 'flotar', nombre: 'Flotar', detalle: 'Sube y baja despacito.' },
  { id: 'respirar', nombre: 'Respirar', detalle: 'Se estira un píxel y vuelve.' },
  { id: 'parpadeo', nombre: 'Parpadeo', detalle: 'Cambia entre tus dos cuadros.', requiereCuadro2: true },
  { id: 'rebote', nombre: 'Rebote', detalle: 'Salta como pelota.', shopId: 'avatar-anim-rebote', precio: 15 },
  { id: 'temblor', nombre: 'Temblor', detalle: 'Cada tanto se sacude, como un error en pantalla.', shopId: 'avatar-anim-temblor', precio: 20 },
  { id: 'chispas', nombre: 'Chispas', detalle: 'Le brillan píxeles alrededor.', shopId: 'avatar-anim-chispas', precio: 25 },
  { id: 'aura', nombre: 'Aura', detalle: 'Un borde de luz que late.', shopId: 'avatar-anim-aura', precio: 30 },
  { id: 'orbita', nombre: 'Órbita', detalle: 'Un píxel que le da vueltas.', shopId: 'avatar-anim-orbita', precio: 35 },
]

const POR_ID = new Map(ANIMACIONES_AVATAR.map((a) => [a.id, a]))

export const animacionAvatar = (id: string | null | undefined) => POR_ID.get(id ?? '') ?? POR_ID.get('quieto')!

/** ¿Puede elegirla? Gratis o comprada; el parpadeo además pide el cuadro 2. */
export function animacionDisponible(a: AnimacionAvatar, compradas: Set<string>, herramientas: Set<HerramientaAvatar>): boolean {
  if (a.requiereCuadro2 && !herramientas.has('cuadro2')) return false
  return !a.shopId || compradas.has(a.shopId)
}

/**
 * La animación que se muestra de verdad: si la guardada ya no vale (no hay
 * cuadro 2, id desconocido), queda quieto. Nunca rompe el dibujo.
 */
export function animacionEfectiva(id: string, tieneCuadro2: boolean): string {
  const a = POR_ID.get(id)
  if (!a) return 'quieto'
  if (a.requiereCuadro2 && !tieneCuadro2) return 'quieto'
  return a.id
}
