// ─── Completar el mazo de un alumno (lo hace el docente) ────────────────────
// Para que nadie se quede sin pelear con el Arquitecto ni sin estar en la
// muestra: toma las cartas que el alumno haya llegado a armar (respetando
// nombres, ids y dibujos), arregla lo que rompa las reglas y completa con
// cartas de relleno hasta 6. Función pura: la usa /admin/arquitecto-prueba.
// Tests en tests/cartas/completar.test.ts.

import { COLORES, RAREZAS, REGLAS, leerColor, leerPoder, leerRareza, validarMazo, type Carta, type Fila, type Rareza } from './reglas'
import { rarezaPara } from './balance'

/** Cartas de relleno (comunes, poder 5): sumadas a lo que tenga, entran en el presupuesto. */
export const RELLENO: { nombre: string; tipo: string; plantilla: string }[] = [
  { nombre: 'Chispa', tipo: 'relleno', plantilla: 'estrella' },
  { nombre: 'Burbuja', tipo: 'relleno', plantilla: 'pocion' },
  { nombre: 'Piedrita', tipo: 'relleno', plantilla: 'cara' },
  { nombre: 'Hojita', tipo: 'relleno', plantilla: 'bicho' },
  { nombre: 'Nubecita', tipo: 'relleno', plantilla: 'corazon' },
  { nombre: 'Clavito', tipo: 'relleno', plantilla: 'espada' },
]

export interface MazoCompletado {
  cartas: Carta[]
  /** Ids de las cartas de relleno, con la plantilla de dibujo de cada una. */
  rellenos: Record<string, string>
  /** Qué se cambió, en palabras (para la vista previa del docente). */
  cambios: string[]
}

const abajo = (r: Rareza): Rareza => RAREZAS[Math.max(0, RAREZAS.indexOf(r) - 1)]

export function completarMazo(filas: Fila[]): MazoCompletado {
  const cambios: string[] = []
  const cartas: Carta[] = []
  const usados = new Set<number>()
  const nombres = new Set<string>()

  // 1. Lo que haya armado: cada fila con nombre, tolerante con lo demás.
  for (const f of filas) {
    if (cartas.length >= REGLAS.cartasPorMazo) { cambios.push(`Sobraba: ${String(f.nombre ?? '?')} (quedó afuera).`); continue }
    const nombre = String(f.nombre ?? '').trim().slice(0, 40)
    if (!nombre || nombres.has(nombre.toLowerCase())) continue
    let id = Number(f.id)
    if (!Number.isInteger(id) || id < 1 || usados.has(id)) id = 0
    let poder = leerPoder(f.poder)
    if (poder === null) { poder = 3; cambios.push(`${nombre}: no tenía poder, quedó en 3.`) }
    if (poder < REGLAS.poderMin || poder > 10) { const p = Math.min(10, Math.max(REGLAS.poderMin, poder)); cambios.push(`${nombre}: poder ${poder} → ${p}.`); poder = p }
    let rareza = leerRareza(f.rareza)
    if (!rareza) { rareza = rarezaPara(poder); cambios.push(`${nombre}: sin rareza, quedó ${rareza}.`) }
    if (poder > REGLAS.rarezas[rareza].poderMax) {
      const p = REGLAS.rarezas[rareza].poderMax
      cambios.push(`${nombre}: es ${rareza}, poder ${poder} → ${p}.`)
      poder = p
    }
    let color = leerColor(f.color)
    if (!color) { color = COLORES[cartas.length % COLORES.length]; cambios.push(`${nombre}: sin color, quedó ${color}.`) }
    if (id) usados.add(id)
    nombres.add(nombre.toLowerCase())
    cartas.push({ id, nombre, tipo: String(f.tipo ?? '').trim().slice(0, 30), poder, rareza, color, extra: null })
  }

  // 2. Ids que faltan (después de los que ya tenía, así no pisan sus dibujos).
  let prox = 1
  const nuevoId = () => { while (usados.has(prox)) prox++; usados.add(prox); return prox }
  for (const c of cartas) if (!c.id) c.id = nuevoId()

  // 3. Relleno hasta 6.
  const rellenos: Record<string, string> = {}
  for (const r of RELLENO) {
    if (cartas.length >= REGLAS.cartasPorMazo) break
    if (nombres.has(r.nombre.toLowerCase())) continue
    const id = nuevoId()
    cartas.push({ id, nombre: r.nombre, tipo: r.tipo, poder: 5, rareza: 'comun', color: COLORES[cartas.length % COLORES.length], extra: null })
    rellenos[String(id)] = r.plantilla
    nombres.add(r.nombre.toLowerCase())
  }
  const n = Object.keys(rellenos).length
  if (n) cambios.push(`Se agregaron ${n} carta${n === 1 ? '' : 's'} de relleno.`)

  // 4. Cuántas de cada rareza: las de más sobran bajan un escalón (la más débil primero).
  for (const r of [...RAREZAS].reverse()) {
    const max = REGLAS.rarezas[r].maxCartas
    const de = cartas.filter((c) => c.rareza === r).sort((a, b) => a.poder - b.poder)
    for (const c of de.slice(0, Math.max(0, de.length - max))) {
      const nueva = abajo(r)
      const p = Math.min(c.poder, REGLAS.rarezas[nueva].poderMax)
      cambios.push(`${c.nombre}: ${r} → ${nueva}${p !== c.poder ? `, poder ${c.poder} → ${p}` : ''}.`)
      c.rareza = nueva
      c.poder = p
    }
  }

  // 5. Presupuesto: primero se achica el relleno; después, de a 1, la más fuerte.
  const total = () => cartas.reduce((s, c) => s + c.poder, 0)
  const antes = total()
  while (total() > REGLAS.presupuesto) {
    const relleno = cartas.filter((c) => rellenos[String(c.id)] && c.poder > REGLAS.poderMin)
    const pool = relleno.length ? relleno : cartas
    const fuerte = pool.reduce((m, c) => (c.poder > m.poder ? c : m))
    fuerte.poder--
  }
  if (antes > REGLAS.presupuesto) cambios.push(`Sumaba ${antes} de poder: se bajó a ${REGLAS.presupuesto} (primero el relleno).`)

  return { cartas, rellenos, cambios }
}

/** ¿Quedó bien? (red de seguridad: si no, no se publica). */
export const mazoCompletoValido = (cartas: Carta[]) => validarMazo(cartas.map((c) => ({ ...c }))).ok
