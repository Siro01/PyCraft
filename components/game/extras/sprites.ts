// Los dos jefes extra del circo, dibujados por píxeles (16×16) con los roles de
// PixelGrid: k tinta · m gris medio · f papel · a acento · w fondo. Se repintan
// solos con los 3 temas. Dibujo original.

export const SPRITE_MALABARISTA = [
  '.......aa.......',
  '..aa...aa...aa..',
  '..aa........aa..',
  '.....kkkkkk.....',
  '....kffffffk....',
  '....kfkffkfk....',
  '....kffaaffk....',
  '.....kkkkkk.....',
  '.k..kaaaaaak..k.',
  '..kkkaaaaaakkk..',
  '....kaaffaak....',
  '....kaaffaak....',
  '....kkkkkkkk....',
  '.....kk..kk.....',
  '.....kk..kk.....',
  '....kkk..kkk....',
]

export const SPRITE_DOMADOR = [
  '.....kkkkk......',
  '.....kkkkk......',
  '.....kaaak......',
  '...kkkkkkkkk....',
  '....kffffffk....',
  '....kfkffkfk....',
  '....kfkkkkfk....',
  '.....kkkkkk.....',
  '...kkaakkaakk..k',
  '..k.kaakkaak.kk.',
  '..k.kaakkaakkk..',
  '.k..kaaaaaak....',
  '.k..kkkkkkkk....',
  '..k..kk..kk.....',
  '...k.kk..kk.....',
  '....kkk..kkk....',
]

export const SPRITE_EXTRA = { malabarista: SPRITE_MALABARISTA, domador: SPRITE_DOMADOR } as const
