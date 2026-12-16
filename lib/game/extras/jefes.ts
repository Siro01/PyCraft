// Jefes extra del Acto III (repaso de SQL para las últimas clases).
//
// Son opcionales: no frenan nada ni cambian el progreso del taller. Cada uno
// tiene tres partes, en orden:
//   1. Rodolfo explica (3 tarjetas con un ejemplo que se puede probar).
//   2. Patio de práctica (3 ejercicios guiados, con pista). Hay que hacerlos
//      para que se abra la pelea: es la «práctica previa».
//   3. La pelea: 5 ataques; cada consulta correcta le saca vida. Equivocarse no
//      resta nada (la gamificación nunca reduce la práctica).
//
// Los dos viven en el circo de la despedida y comparten la misma base: la
// tabla `artistas`. Para corregir no se escribe la salida a mano: se corre la
// solución sobre la misma base y se comparan los resultados.

export type ExtraId = 'malabarista' | 'domador'

export interface Ejemplo {
  titulo: string
  /** Lo que explica Rodolfo, en 1 o 2 oraciones. */
  texto: string
  codigo: string
}

export interface EjercicioExtra {
  id: string
  consigna: string
  /** Lo que aparece en el editor al empezar. */
  inicial: string
  solucion: string
  /** ¿Importa el orden de las filas? (sí cuando la consigna pide ORDER BY). */
  orden: boolean
  pista: string
}

export interface JefeExtra {
  id: ExtraId
  nombre: string
  titulo: string
  tema: string
  /** Para la placa del mapa. */
  resumen: string
  intro: string
  victoria: string
  explicacion: Ejemplo[]
  practica: EjercicioExtra[]
  pelea: EjercicioExtra[]
  hpMax: number
}

/** Diamantes de la primera victoria (como un jefe secreto, pero más fácil). */
export const PREMIO_EXTRA = 15
/** Id en el registro de la tienda (el mismo mecanismo que los jefes secretos). */
export const idPremioExtra = (id: ExtraId) => `extra-${id}`

export const BASE_CIRCO = `CREATE TABLE artistas (
  id INTEGER PRIMARY KEY,
  nombre TEXT,
  numero TEXT,
  edad INTEGER,
  aplausos INTEGER
);
INSERT INTO artistas (nombre, numero, edad, aplausos) VALUES
  ('Lola', 'malabares', 12, 80),
  ('Tito', 'payaso', 11, 95),
  ('Mora', 'acrobacia', 13, 120),
  ('Beto', 'malabares', 10, 60),
  ('Nina', 'magia', 12, 110),
  ('Fede', 'acrobacia', 11, 70),
  ('Uma', 'payaso', 13, 85),
  ('Rulo', 'magia', 10, 40);`

const MALABARISTA: JefeExtra = {
  id: 'malabarista',
  nombre: 'El Malabarista',
  titulo: 'EXTRA-01',
  tema: 'SELECT · WHERE · ORDER BY',
  resumen: 'Elegí, filtrá y ordená las filas del circo.',
  intro: 'Tiro las filas al aire y caen todas mezcladas. ¿Sabés elegir las que pido y ponerlas en orden?',
  victoria: '¡Se me cayeron todas las pelotas! Elegís, filtrás y ordenás como un artista.',
  hpMax: 250,
  explicacion: [
    {
      titulo: 'SELECT elige columnas',
      texto: 'Es como mirar el cartel del circo: decís qué columnas querés ver y de qué tabla.',
      codigo: 'SELECT nombre, numero FROM artistas;',
    },
    {
      titulo: 'WHERE filtra filas',
      texto: 'El WHERE es un colador: solo pasan las filas que cumplen la condición. Los textos van entre comillas.',
      codigo: "SELECT nombre FROM artistas WHERE numero = 'magia';",
    },
    {
      titulo: 'ORDER BY ordena',
      texto: 'ORDER BY va al final. Solo, ordena de menor a mayor; con DESC, de mayor a menor.',
      codigo: 'SELECT nombre, aplausos FROM artistas ORDER BY aplausos DESC;',
    },
  ],
  practica: [
    {
      id: 'm-p1',
      consigna: 'Mostrá solo el nombre de todos los artistas.',
      inicial: 'SELECT ___ FROM artistas;',
      solucion: 'SELECT nombre FROM artistas;',
      orden: false,
      pista: 'Después de SELECT va la columna que querés ver: nombre.',
    },
    {
      id: 'm-p2',
      consigna: 'Mostrá el nombre de los artistas que hacen malabares.',
      inicial: "SELECT nombre FROM artistas WHERE numero = '___';",
      solucion: "SELECT nombre FROM artistas WHERE numero = 'malabares';",
      orden: false,
      pista: "El número se escribe entre comillas, igual que en la tabla: 'malabares'.",
    },
    {
      id: 'm-p3',
      consigna: 'Mostrá nombre y aplausos de todos, de MENOS a MÁS aplausos.',
      inicial: 'SELECT nombre, aplausos FROM artistas ORDER BY ___;',
      solucion: 'SELECT nombre, aplausos FROM artistas ORDER BY aplausos;',
      orden: true,
      pista: 'ORDER BY aplausos ordena de menor a mayor (no hace falta DESC).',
    },
  ],
  pelea: [
    {
      id: 'm-1',
      consigna: 'Mostrá nombre y número de todos los artistas.',
      inicial: '',
      solucion: 'SELECT nombre, numero FROM artistas;',
      orden: false,
      pista: 'Dos columnas, separadas por coma.',
    },
    {
      id: 'm-2',
      consigna: 'Mostrá el nombre de los artistas con MÁS de 100 aplausos.',
      inicial: '',
      solucion: 'SELECT nombre FROM artistas WHERE aplausos > 100;',
      orden: false,
      pista: 'WHERE aplausos > 100 (los números van sin comillas).',
    },
    {
      id: 'm-3',
      consigna: 'Mostrá nombre y edad de los artistas de 12 años o más.',
      inicial: '',
      solucion: 'SELECT nombre, edad FROM artistas WHERE edad >= 12;',
      orden: false,
      pista: '"12 o más" se escribe >= 12.',
    },
    {
      id: 'm-4',
      consigna: 'Mostrá el nombre de los artistas de acrobacia, de MÁS a MENOS aplausos.',
      inicial: '',
      solucion: "SELECT nombre FROM artistas WHERE numero = 'acrobacia' ORDER BY aplausos DESC;",
      orden: true,
      pista: 'Primero WHERE, después ORDER BY aplausos DESC.',
    },
    {
      id: 'm-5',
      consigna: 'Mostrá nombre y aplausos de los payasos, de menos a más aplausos.',
      inicial: '',
      solucion: "SELECT nombre, aplausos FROM artistas WHERE numero = 'payaso' ORDER BY aplausos;",
      orden: true,
      pista: "WHERE numero = 'payaso' y al final ORDER BY aplausos.",
    },
  ],
}

const DOMADOR: JefeExtra = {
  id: 'domador',
  nombre: 'El Domador',
  titulo: 'EXTRA-02',
  tema: 'COUNT · SUM · AVG · GROUP BY',
  resumen: 'Contá, sumá y agrupá a los artistas.',
  intro: 'Mis fieras no se quedan quietas: hay que contarlas, sumarlas y meterlas en grupos. ¿Te animás?',
  victoria: '¡Domaste a todas las filas! Ya sabés contar, sumar y agrupar.',
  hpMax: 250,
  explicacion: [
    {
      titulo: 'COUNT cuenta filas',
      texto: 'COUNT(*) te dice cuántas filas hay. Con WHERE, cuenta solo las que pasan el colador.',
      codigo: 'SELECT COUNT(*) FROM artistas;',
    },
    {
      titulo: 'SUM suma, AVG promedia',
      texto: 'SUM(columna) suma todos los valores de una columna; AVG(columna) saca el promedio.',
      codigo: 'SELECT SUM(aplausos), AVG(edad) FROM artistas;',
    },
    {
      titulo: 'GROUP BY arma pilas',
      texto: 'GROUP BY junta las filas en pilas (una por número) y COUNT o SUM trabajan en cada pila.',
      codigo: 'SELECT numero, COUNT(*) FROM artistas GROUP BY numero;',
    },
  ],
  practica: [
    {
      id: 'd-p1',
      consigna: '¿Cuántos artistas hay en el circo?',
      inicial: 'SELECT ___ FROM artistas;',
      solucion: 'SELECT COUNT(*) FROM artistas;',
      orden: false,
      pista: 'COUNT(*) cuenta todas las filas.',
    },
    {
      id: 'd-p2',
      consigna: 'Sumá los aplausos de todos los artistas.',
      inicial: 'SELECT SUM(___) FROM artistas;',
      solucion: 'SELECT SUM(aplausos) FROM artistas;',
      orden: false,
      pista: 'Adentro de SUM va la columna que querés sumar.',
    },
    {
      id: 'd-p3',
      consigna: 'Contá cuántos artistas hay en cada número.',
      inicial: 'SELECT numero, COUNT(*) FROM artistas GROUP BY ___;',
      solucion: 'SELECT numero, COUNT(*) FROM artistas GROUP BY numero;',
      orden: false,
      pista: 'Querés una pila por número: GROUP BY numero.',
    },
  ],
  pelea: [
    {
      id: 'd-1',
      consigna: '¿Cuántos artistas hacen magia?',
      inicial: '',
      solucion: "SELECT COUNT(*) FROM artistas WHERE numero = 'magia';",
      orden: false,
      pista: "COUNT(*) con WHERE numero = 'magia'.",
    },
    {
      id: 'd-2',
      consigna: '¿Cuál es el promedio de edad de los artistas?',
      inicial: '',
      solucion: 'SELECT AVG(edad) FROM artistas;',
      orden: false,
      pista: 'El promedio es AVG.',
    },
    {
      id: 'd-3',
      consigna: 'Sumá los aplausos de los payasos.',
      inicial: '',
      solucion: "SELECT SUM(aplausos) FROM artistas WHERE numero = 'payaso';",
      orden: false,
      pista: "SUM(aplausos) con WHERE numero = 'payaso'.",
    },
    {
      id: 'd-4',
      consigna: 'Mostrá cada número con el total de aplausos que junta.',
      inicial: '',
      solucion: 'SELECT numero, SUM(aplausos) FROM artistas GROUP BY numero;',
      orden: false,
      pista: 'SELECT numero, SUM(aplausos) ... GROUP BY numero.',
    },
    {
      id: 'd-5',
      consigna: 'Mostrá cada número con el promedio de edad de sus artistas.',
      inicial: '',
      solucion: 'SELECT numero, AVG(edad) FROM artistas GROUP BY numero;',
      orden: false,
      pista: 'Como el anterior, pero con AVG(edad).',
    },
  ],
}

export const JEFES_EXTRA: JefeExtra[] = [MALABARISTA, DOMADOR]

export const getJefeExtra = (id: string): JefeExtra | undefined => JEFES_EXTRA.find((j) => j.id === id)

/** Vida que saca cada ataque bien hecho (5 ataques = toda la vida). */
export const golpeExtra = (j: JefeExtra) => Math.ceil(j.hpMax / j.pelea.length)

// ── Corrección: comparar lo del alumno con la solución ───────────────────────

export interface ResultadoSql { columns: string[]; rows: string[][] }

/** Números como números (95 = 95.0), textos sin espacios de más. */
function celda(v: string): string {
  const t = String(v ?? '').trim()
  if (t !== '' && !Number.isNaN(Number(t))) return String(Number(t))
  return t
}

export type Veredicto =
  | { ok: true }
  | { ok: false; motivo: 'vacio' | 'columnas' | 'filas' | 'valores' | 'orden' }

export function comparar(alumno: ResultadoSql, esperado: ResultadoSql, orden: boolean): Veredicto {
  if (alumno.rows.length === 0 && esperado.rows.length > 0) return { ok: false, motivo: 'vacio' }
  if (alumno.columns.length !== esperado.columns.length) return { ok: false, motivo: 'columnas' }
  if (alumno.rows.length !== esperado.rows.length) return { ok: false, motivo: 'filas' }
  const a = alumno.rows.map((r) => r.map(celda).join('\u0001'))
  const e = esperado.rows.map((r) => r.map(celda).join('\u0001'))
  if (a.every((fila, i) => fila === e[i])) return { ok: true }
  const as = [...a].sort()
  const es = [...e].sort()
  const mismas = as.every((fila, i) => fila === es[i])
  if (mismas) return orden ? { ok: false, motivo: 'orden' } : { ok: true }
  return { ok: false, motivo: 'valores' }
}

/** Lo que dice Rodolfo cuando la consulta anduvo pero no es lo que se pedía. */
export const MOTIVO_TEXTO: Record<Exclude<Veredicto, { ok: true }>['motivo'], string> = {
  vacio: 'Tu consulta no trajo ninguna fila. Fijate el WHERE: capaz está filtrando de más.',
  columnas: 'Trajiste otras columnas. Mirá bien qué pide la consigna después de "Mostrá".',
  filas: 'Te salieron más (o menos) filas de las que hacen falta. Revisá la condición del WHERE.',
  valores: 'Las filas no son las que se piden. Leé otra vez la consigna, con calma.',
  orden: '¡Casi! Las filas están bien, pero en otro orden. Revisá el ORDER BY (¿con DESC o sin?).',
}

// ── Lo que se guarda en esta PC ──────────────────────────────────────────────

export interface AvanceExtra { practica: string[]; pelea: string[] }
const CLAVE = (id: ExtraId) => `pysql:extra:${id}`

export function leerAvance(id: ExtraId): AvanceExtra {
  try {
    const raw = localStorage.getItem(CLAVE(id))
    const a = raw ? (JSON.parse(raw) as Partial<AvanceExtra>) : {}
    return { practica: Array.isArray(a.practica) ? a.practica : [], pelea: Array.isArray(a.pelea) ? a.pelea : [] }
  } catch { return { practica: [], pelea: [] } }
}

export function guardarAvance(id: ExtraId, a: AvanceExtra): void {
  try { localStorage.setItem(CLAVE(id), JSON.stringify(a)) } catch { /* sin localStorage no se guarda */ }
}
