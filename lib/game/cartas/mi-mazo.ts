// ─── Mi mazo (/presentacion/mi-mazo) ────────────────────────────────────────
// El alumno entra con su usuario y se lleva su mazo: lo juega en la web o lo
// baja como un juego en un solo archivo .py. El archivo es una cabecera con SUS
// datos (cartas, dibujos, código: lo que puede leer y cambiar) y abajo el motor
// `public/juego/motor.py`, que es igual para todos. Puro: tests/cartas/mi-mazo.test.ts.

import type { FotoPublicada } from './area-store'
import { mazoPublicado } from './arquitecto'
import { completarMazo } from './completar'
import { MAZOS_CPU, MAZO_ARQUITECTO } from './cpu'
import { PALETA, sanearDisenos, type DisenosMazo } from './paleta'
import { PLANTILLAS_FRENTE } from './plantillas-arte'
import { RAREZAS, REGLAS, filaDeCarta, type Carta, type Fila } from './reglas'

// ─── Qué mazo se lleva ───────────────────────────────────────────────────────

export interface ProyectoGuardado {
  titulo?: string | null
  lema?: string | null
  alias?: string | null
  python_code?: string | null
  disenos?: unknown
  publicado?: boolean | null
  publicado_snapshot?: FotoPublicada | null
}

export interface MiMazo {
  foto: FotoPublicada
  /** publicado: tal cual · completado: sus cartas arregladas y con relleno · prestado: no había ninguna. */
  origen: 'publicado' | 'completado' | 'prestado'
}

/** El mazo del alumno. Si no publicó (o su mazo rompe las reglas) se completa
 *  acá, en memoria, para que nadie se quede sin jugar: en su cuenta no se escribe nada. */
export function armarMiMazo(p: ProyectoGuardado | null, filasReino: Fila[]): MiMazo {
  const publicada = p?.publicado ? p.publicado_snapshot ?? null : null
  const codigo = publicada?.python_code?.trim() ? publicada.python_code : p?.python_code ?? ''
  if (publicada && mazoPublicado(publicada)) {
    return { origen: 'publicado', foto: { ...publicada, python_code: codigo, disenos: sanearDisenos(publicada.disenos) } }
  }
  const filas = publicada?.filas?.length ? publicada.filas : filasReino
  const { cartas, rellenos } = completarMazo(filas)
  const disenos: DisenosMazo = sanearDisenos(publicada?.disenos ?? p?.disenos)
  const frente = { ...disenos.frente }
  for (const [id, plantilla] of Object.entries(rellenos)) {
    const t = PLANTILLAS_FRENTE.find((x) => x.id === plantilla)
    if (t) frente[id] = { p: t.p, liso: false }
  }
  return {
    origen: Object.keys(rellenos).length === cartas.length ? 'prestado' : 'completado',
    foto: {
      titulo: publicada?.titulo || p?.titulo || 'Mi mazo',
      lema: publicada?.lema || p?.lema || '',
      alias: publicada?.alias || p?.alias || '',
      equipo: publicada?.equipo ?? null,
      columnas: ['id', 'nombre', 'tipo', 'poder', 'rareza', 'color'],
      filas: cartas.map(filaDeCarta),
      orden_ids: [...cartas].sort((a, b) => b.poder - a.poder).map((c) => c.id),
      python_code: codigo,
      textos_carta: {},
      disenos: { ...disenos, frente },
      publicado_at: '',
    },
  }
}

// ─── El archivo .py ──────────────────────────────────────────────────────────

/** Un valor como literal de Python. */
function py(v: unknown): string {
  if (v === null || v === undefined) return 'None'
  if (typeof v === 'boolean') return v ? 'True' : 'False'
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'None'
  if (Array.isArray(v)) return `[${v.map(py).join(', ')}]`
  if (typeof v === 'object') return `{${Object.entries(v as object).map(([k, x]) => `${py(k)}: ${py(x)}`).join(', ')}}`
  return JSON.stringify(String(v)) // un texto JSON también es un texto válido en Python
}

/** El código del alumno, legible y editable en el archivo, sin que pueda romper el archivo. */
export function codigoPy(codigo: string): string {
  const c = codigo.replace(/\r\n?/g, '\n').replace(/\0/g, '').trim()
  // Texto crudo (r'''…'''): se ve igual que en AreaTrabajo. Termina en salto de
  // línea, así ni una comilla ni una \ del final tocan el cierre.
  for (const q of ["'''", '"""']) if (!c.includes(q)) return `r${q}\n${c}\n${q}`
  return `(\n${c.split('\n').map((l) => `    ${JSON.stringify(`${l}\n`)}`).join('\n')}\n)`
}

/** Un renglón de comentario: sin saltos que se escapen del #. */
const renglon = (s: string) => s.replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]+/g, ' ').trim()

/** Los dibujos por id de carta (ids numéricos, solo los de estas cartas). */
const dibujosPy = (cartas: Carta[], arte: Record<string, { p: string }>, sangria: string) =>
  `{\n${cartas.filter((c) => arte[String(c.id)]?.p).map((c) => `${sangria}    ${c.id}: ${py(arte[String(c.id)].p)},`).join('\n')}\n${sangria}}`

/** Cada carta en palabras: las columnas de su tabla, en su orden, con los valores que lee el juego. */
function filasPy(foto: FotoPublicada, cartas: Carta[]): string {
  const cols = foto.columnas?.length ? foto.columnas : Object.keys(foto.filas[0] ?? {})
  return foto.filas.map((f, i) => {
    const c = cartas[i]
    const fila: Record<string, unknown> = { id: c.id, nombre: c.nombre, tipo: c.tipo, poder: c.poder, rareza: c.rareza, color: c.color }
    for (const col of cols) if (!Object.prototype.hasOwnProperty.call(fila, col.toLowerCase())) fila[col] = f[col]
    return `    ${py(fila)},`
  }).join('\n')
}

export const RIVALES = [...MAZOS_CPU, MAZO_ARQUITECTO]
const ESTILO: Record<string, string> = { novato: 'azar', tanque: 'poder', jefe: 'astuta', arquitecto: 'azar' }

/** El juego entero en un archivo. `motor` es el contenido de public/juego/motor.py. */
export function armarPy(foto: FotoPublicada, motor: string): string {
  const cartas = mazoPublicado(foto)
  if (!cartas) throw new Error('El mazo no cumple las reglas')
  const titulo = renglon(foto.titulo || 'Mi mazo')
  const alias = renglon(foto.alias || '').replace(/^sin alias$/i, '')
  const rivales = RIVALES.map((r) => `    {
        "id": ${py(r.id)}, "titulo": ${py(r.titulo)}, "lema": ${py(r.lema)}, "estilo": ${py(ESTILO[r.id])},
        "cartas": [
${r.cartas.map((c) => `            ${py({ id: c.id, nombre: c.nombre, tipo: c.tipo, poder: c.poder, rareza: c.rareza, color: c.color })},`).join('\n')}
        ],
        "dibujos": ${dibujosPy(r.cartas, r.arte, '        ')},
    },`).join('\n')
  const reglas = {
    presupuesto: REGLAS.presupuesto, ventaja: REGLAS.ventaja, rondas: REGLAS.rondas, colores: REGLAS.colores,
    rarezas: RAREZAS.map((r) => [r, REGLAS.rarezas[r].poderMax, REGLAS.rarezas[r].maxCartas]),
    economia: [['presupuesto', REGLAS.presupuesto], ['cartas_por_mazo', REGLAS.cartasPorMazo], ['ventaja', REGLAS.ventaja]],
  }
  return `# ════════════════════════════════════════════════════════════════════════════
#  ${titulo}${alias ? ` · por ${alias}` : ''}
#  Mi mazo de PyCraft BossRush, 2026
#
#  Para jugar: doble clic en este archivo.
#  Para ver y cambiar el código: abrilo con IDLE, Thonny o VS Code.
#  Necesita Python 3 (python.org) y nada más. Funciona sin internet.
# ════════════════════════════════════════════════════════════════════════════

TITULO = ${py(titulo)}
ALIAS = ${py(alias)}
LEMA = ${py(renglon(foto.lema || ''))}

# Tus cartas. Probá cambiar un nombre o un poder y volvé a jugar.
CARTAS = [
${filasPy(foto, cartas)}
]

# El código que escribiste en AreaTrabajo.
TU_CODIGO = ${codigoPy(foto.python_code ?? '')}

# Tus dibujos: 16 × 16, cada letra es un color de la PALETA y el punto es transparente.
DIBUJOS = ${dibujosPy(cartas, foto.disenos?.frente ?? {}, '')}

PALETA = ${py(Object.fromEntries(PALETA.map((c) => [c.id, c.hex])))}

REGLAS = ${py(reglas)}

# Los rivales: el último es el jefe final.
RIVALES = [
${rivales}
]

${motor.replace(/\r\n?/g, '\n')}`
}

/** "DEIGARL MAZO" → deigarl_mazo.py */
export function nombreArchivo(titulo: string): string {
  const base = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40)
  return `${base ? `mazo_${base.replace(/^mazo_/, '')}` : 'mi_mazo'}.py`
}
