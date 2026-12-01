// ─── Mi Avatar: el dibujo que va al lado del nombre ─────────────────────────
// Mismo formato que el frente de una carta: 16×16, un carácter por casilla
// con la paleta fija PyCraft ('.' = transparente). Así se ve igual en los 3
// temas y reusa el editor, la sombra/luz y el espejo de las cartas.
//
// El docente abre "Mi Avatar" por aula y va prendiendo las herramientas de a
// una (aulas.avatar_habilitado y aulas.avatar_herramientas, migración 021):
// el lápiz y la goma están siempre; lo demás se descubre de a poco.

import { RAMPAS, TRANSPARENTE, colorDe, sanear, vacio } from '@/lib/game/cartas/paleta'

export const AVATAR = { w: 16, h: 16 } as const

export const avatarVacio = () => vacio(AVATAR.w, AVATAR.h)

export interface AvatarDatos {
  pixeles: string
  /** Segundo dibujo, para la animación "parpadeo". */
  cuadro2: string | null
  animacion: string
  updated_at: string
}

export const AVATAR_VACIO: AvatarDatos = {
  pixeles: avatarVacio(), cuadro2: null, animacion: 'quieto', updated_at: new Date(0).toISOString(),
}

/** Lo que venga de la red o de un borrador viejo, con la forma justa. */
export function sanearAvatar(raw: unknown): AvatarDatos {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<AvatarDatos>
  const c2 = typeof o.cuadro2 === 'string' && o.cuadro2.length > 0 ? sanear(o.cuadro2, AVATAR.w, AVATAR.h) : null
  return {
    pixeles: sanear(o.pixeles, AVATAR.w, AVATAR.h),
    cuadro2: c2,
    animacion: typeof o.animacion === 'string' && o.animacion.length <= 30 ? o.animacion : 'quieto',
    updated_at: typeof o.updated_at === 'string' ? o.updated_at : AVATAR_VACIO.updated_at,
  }
}

export const avatarVacioDibujo = (a: AvatarDatos | null | undefined) => !a || !/[^.]/.test(a.pixeles)

// ─── Herramientas que habilita el docente ───────────────────────────────────

export type HerramientaAvatar =
  | 'lapiz' | 'goma'
  | 'balde' | 'gotero' | 'espejo' | 'sombra_luz' | 'paleta_completa' | 'plantillas' | 'animaciones' | 'cuadro2'

export const HERRAMIENTAS_BASE: HerramientaAvatar[] = ['lapiz', 'goma']

/** Las que el docente prende de a una, en el orden sugerido para descubrirlas. */
export const HERRAMIENTAS_AVATAR: { id: HerramientaAvatar; nombre: string; detalle: string }[] = [
  { id: 'balde', nombre: 'Balde', detalle: 'Rellena una zona del mismo color' },
  { id: 'gotero', nombre: 'Gotero', detalle: 'Toma un color del dibujo' },
  { id: 'espejo', nombre: 'Espejo', detalle: 'Pinta los dos lados a la vez' },
  { id: 'sombra_luz', nombre: 'Sombra y luz', detalle: 'Oscurece o aclara un tono' },
  { id: 'paleta_completa', nombre: 'Paleta completa', detalle: 'Los 10 colores (antes, solo 4)' },
  { id: 'plantillas', nombre: 'Plantillas', detalle: 'Figuras para arrancar' },
  { id: 'animaciones', nombre: 'Animaciones', detalle: 'Elegir cómo se mueve el avatar' },
  { id: 'cuadro2', nombre: 'Cuadro 2', detalle: 'Un segundo dibujo para parpadear' },
]

const IDS = new Set<string>([...HERRAMIENTAS_BASE, ...HERRAMIENTAS_AVATAR.map((h) => h.id)])

export const TODAS_LAS_HERRAMIENTAS: HerramientaAvatar[] = [...HERRAMIENTAS_BASE, ...HERRAMIENTAS_AVATAR.map((h) => h.id)]

/** De la columna de la base (o de lo que sea) a un conjunto válido, siempre con lápiz y goma. */
export function sanearHerramientas(raw: unknown): Set<HerramientaAvatar> {
  const out = new Set<HerramientaAvatar>(HERRAMIENTAS_BASE)
  if (Array.isArray(raw)) for (const h of raw) if (typeof h === 'string' && IDS.has(h)) out.add(h as HerramientaAvatar)
  return out
}

/** Sin "paleta completa": solo 4 rampas (tinta, hueso, carmesí, celeste). */
export const RAMPAS_INICIALES = ['tinta', 'hueso', 'carmesi', 'celeste']

export const rampasPermitidas = (h: Set<HerramientaAvatar>) =>
  h.has('paleta_completa') ? RAMPAS : RAMPAS.filter((r) => RAMPAS_INICIALES.includes(r.id))

// ─── Plantillas (originales) ────────────────────────────────────────────────

function arte(filas: string[], leyenda: Record<string, string>): string {
  let out = ''
  for (let y = 0; y < AVATAR.h; y++) {
    const fila = (filas[y] ?? '').padEnd(AVATAR.w, '.').slice(0, AVATAR.w)
    for (const ch of fila) out += ch === '.' ? TRANSPARENTE : (leyenda[ch] ?? TRANSPARENTE)
  }
  return out
}

const T = (n: number) => colorDe('tinta', n)
const C = (r: string, n: number) => colorDe(r, n)

export interface PlantillaAvatar { id: string; nombre: string; p: string }

export const PLANTILLAS_AVATAR: PlantillaAvatar[] = [
  {
    id: 'carita', nombre: 'Carita',
    p: arte([
      '................',
      '.....######.....',
      '...##hhhhhh##...',
      '..#hhhhhhhhhh#..',
      '..#hhhhhhhhhh#..',
      '.#hhhhhhhhhhhh#.',
      '.#hhh#hhhh#hhh#.',
      '.#hhh#hhhh#hhh#.',
      '.#hrrhhhhhhrrh#.',
      '.#hhhhhhhhhhhh#.',
      '.#hhh#hhhh#hhh#.',
      '..#hhh####hhh#..',
      '..#hhhhhhhhhh#..',
      '...##hhhhhh##...',
      '.....######.....',
      '................',
    ], { '#': T(0), h: C('hueso', 1), r: C('carmesi', 2) }),
  },
  {
    id: 'robot', nombre: 'Robot',
    p: arte([
      '.......##.......',
      '.......#a.......',
      '....########....',
      '...#ssssssss#...',
      '..#ssssssssss#..',
      '..#s########s#..',
      '..#s#cc##cc#s#..',
      '..#s#cc##cc#s#..',
      '..#s########s#..',
      '..#ssssssssss#..',
      '..#ss#a#a#ass#..',
      '..#ssssssssss#..',
      '...##########...',
      '.....#dddd#.....',
      '...##dddddd##...',
      '..#dddddddddd#..',
    ], { '#': T(0), s: T(3), d: T(2), c: C('celeste', 2), a: C('ambar', 1) }),
  },
  {
    id: 'gato', nombre: 'Gato',
    p: arte([
      '................',
      '..##........##..',
      '..#n#......#n#..',
      '..#nn######nn#..',
      '..#nnnnnnnnnn#..',
      '.#nnnnnnnnnnnn#.',
      '.#nnvvnnnnvvnn#.',
      '.#nnv#nnnnv#nn#.',
      '.#nnnnnnnnnnnn#.',
      '.#nnnnnrrnnnnn#.',
      '.#n#nnn##nnn#n#.',
      '..#nnnnnnnnnn#..',
      '...##nnnnnn##...',
      '.....######.....',
      '................',
      '................',
    ], { '#': T(0), n: C('calabaza', 1), v: C('lima', 1), r: C('carmesi', 2) }),
  },
  {
    id: 'hongo', nombre: 'Hongo',
    p: arte([
      '................',
      '.....######.....',
      '...##rrrrrr##...',
      '..#rrwwrrrrrr#..',
      '.#rrrwwrrrwwrr#.',
      '.#rrrrrrrrwwrr#.',
      '#rrwwrrrrrrrrrr#',
      '#rrwwrrrrrwwrrr#',
      '################',
      '....#hhhhhh#....',
      '....#h#hh#h#....',
      '....#hhhhhh#....',
      '....#hh##hh#....',
      '....#hhhhhh#....',
      '.....######.....',
      '................',
    ], { '#': T(0), r: C('carmesi', 1), w: T(4), h: C('hueso', 1) }),
  },
]

/** Un avatar de ejemplo por índice (para las páginas de prueba). */
export function avatarDeEjemplo(i: number, animacion = 'quieto'): AvatarDatos {
  const p = PLANTILLAS_AVATAR[i % PLANTILLAS_AVATAR.length]
  return { pixeles: p.p, cuadro2: null, animacion, updated_at: new Date().toISOString() }
}
