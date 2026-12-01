import { describe, expect, it } from 'vitest'
import {
  AVATAR, PLANTILLAS_AVATAR, RAMPAS_INICIALES, TODAS_LAS_HERRAMIENTAS, avatarVacio, rampasPermitidas, sanearAvatar, sanearHerramientas,
} from '@/lib/game/avatar/avatar'
import { ANIMACIONES_AVATAR, animacionDisponible, animacionEfectiva } from '@/lib/game/avatar/animaciones'
import { accesoDeAula } from '@/lib/game/avatar/acceso'
import { SHOP_CATALOG } from '@/lib/game/shop'

// La misma regla que la tabla `avatares` (migración 021).
const FORMATO_DB = /^[0-9a-z.]{256}$/

describe('Mi Avatar: el dibujo', () => {
  it('las plantillas tienen 16×16, cumplen el formato de la base y no están vacías', () => {
    expect(AVATAR.w * AVATAR.h).toBe(256)
    for (const t of PLANTILLAS_AVATAR) {
      expect(t.p, t.id).toMatch(FORMATO_DB)
      expect(/[^.]/.test(t.p), t.id).toBe(true)
    }
    expect(avatarVacio()).toMatch(FORMATO_DB)
  })

  it('sanear deja siempre algo que la base acepta', () => {
    const a = sanearAvatar({ pixeles: 'ZZ!!' + 'x'.repeat(400), cuadro2: '', animacion: 'a'.repeat(50) })
    expect(a.pixeles).toMatch(FORMATO_DB)
    expect(a.cuadro2).toBeNull()
    expect(a.animacion).toBe('quieto')
    expect(sanearAvatar(null).pixeles).toBe(avatarVacio())
    expect(sanearAvatar({ pixeles: PLANTILLAS_AVATAR[0].p, cuadro2: PLANTILLAS_AVATAR[1].p }).cuadro2).toBe(PLANTILLAS_AVATAR[1].p)
  })
})

describe('Mi Avatar: herramientas por aula', () => {
  it('lápiz y goma siempre; lo desconocido se ignora', () => {
    expect([...sanearHerramientas(null)].sort()).toEqual(['goma', 'lapiz'])
    expect(sanearHerramientas(['balde', 'hackear', 3]).has('balde')).toBe(true)
    expect(sanearHerramientas(['balde', 'hackear']).has('hackear' as never)).toBe(false)
  })

  it('sin paleta completa, solo 4 rampas', () => {
    expect(rampasPermitidas(sanearHerramientas([])).map((r) => r.id)).toEqual(RAMPAS_INICIALES)
    expect(rampasPermitidas(sanearHerramientas(['paleta_completa'])).length).toBeGreaterThan(4)
  })

  it('cerrado sin la columna o sin habilitar; abierto con lo que eligió el docente', () => {
    expect(accesoDeAula(null).abierto).toBe(false)
    expect(accesoDeAula({}).abierto).toBe(false)
    const a = accesoDeAula({ avatar_habilitado: true, avatar_herramientas: ['espejo'] })
    expect(a.abierto).toBe(true)
    expect([...a.herramientas].sort()).toEqual(['espejo', 'goma', 'lapiz'])
  })
})

describe('Mi Avatar: animaciones', () => {
  it('cada animación paga está a la venta en el Mercader, en la solapa Avatar', () => {
    const pagas = ANIMACIONES_AVATAR.filter((a) => a.shopId)
    expect(pagas.length).toBeGreaterThan(0)
    for (const a of pagas) {
      const item = SHOP_CATALOG.find((i) => i.id === a.shopId)
      expect(item?.category, a.id).toBe('avatar')
      expect(item?.price, a.id).toBe(a.precio)
    }
    expect(new Set(SHOP_CATALOG.map((i) => i.id)).size).toBe(SHOP_CATALOG.length)
  })

  it('gratis o comprada; el parpadeo pide el cuadro 2', () => {
    const todas = new Set(TODAS_LAS_HERRAMIENTAS)
    const sinCuadro = sanearHerramientas(['animaciones'])
    const flotar = ANIMACIONES_AVATAR.find((a) => a.id === 'flotar')!
    const aura = ANIMACIONES_AVATAR.find((a) => a.id === 'aura')!
    const parpadeo = ANIMACIONES_AVATAR.find((a) => a.id === 'parpadeo')!
    expect(animacionDisponible(flotar, new Set(), sinCuadro)).toBe(true)
    expect(animacionDisponible(aura, new Set(), todas)).toBe(false)
    expect(animacionDisponible(aura, new Set([aura.shopId!]), todas)).toBe(true)
    expect(animacionDisponible(parpadeo, new Set(), sinCuadro)).toBe(false)
    expect(animacionDisponible(parpadeo, new Set(), todas)).toBe(true)
  })

  it('una animación que ya no vale se muestra quieta (nunca rompe el dibujo)', () => {
    expect(animacionEfectiva('parpadeo', false)).toBe('quieto')
    expect(animacionEfectiva('parpadeo', true)).toBe('parpadeo')
    expect(animacionEfectiva('inventada', true)).toBe('quieto')
  })
})
