// ─── Huecos con guía (como el placeholder de un casillero) ───────────────────
// Afuera del editor el código sigue llevando ___ en cada hueco sin completar
// (así lo revisan los errores y el guardado). Adentro, el hueco está vacío y se
// ve una palabra en gris que desaparece al escribir y vuelve si se borra.

export interface Hueco { from: number; to: number; guia: string }

const MARCA = '___'

/** "FROM ___" → el texto sin marcas y dónde va cada hueco. */
export function separarHuecos(texto: string, guias: readonly string[]): { doc: string; huecos: Hueco[] } {
  const partes = texto.split(MARCA)
  const huecos: Hueco[] = []
  let doc = partes[0] ?? ''
  partes.slice(1).forEach((p, i) => {
    huecos.push({ from: doc.length, to: doc.length, guia: guias[i] ?? 'completá' })
    doc += p
  })
  return { doc, huecos }
}

/** El camino inverso: cada hueco que sigue vacío vuelve a ser ___. */
export function unirHuecos(doc: string, huecos: readonly Hueco[]): string {
  let out = ''
  let desde = 0
  for (const h of huecos) {
    if (h.from !== h.to) continue
    out += doc.slice(desde, h.from) + MARCA
    desde = h.from
  }
  return out + doc.slice(desde)
}
