// ─── Los Monigotes: un cierre de etapa en AreaTrabajo ───────────────────────
// Al terminar una etapa de la guía aparece su monigote (el muñeco de práctica
// de la Biblioteca): 3 ataques cortos que se resuelven con código SOBRE EL
// MAZO DEL ALUMNO. Cada mazo da otra respuesta, así que la esperada se saca
// del mismo mazo (con una consulta de referencia o una cuenta en JS).
//
// Solo el código tipeado hace daño. Si está mal, Rodolfo explica y no se
// pierde nada. El monigote nunca bloquea publicar. Plan: PLAN-MONIGOTES.md.
// Funciones puras (sin React ni Pyodide): tests en tests/cartas/monigotes.test.ts.
// Textos cortos a propósito: una línea de consigna, nada más.

import type { Database, QueryExecResult } from 'sql.js'
import { COLUMNAS_FIJAS, leerPoder, type Fila } from './reglas'
import { leerTablaCartas, sentencias } from './mazo'

export type EtapaMonigote = 'crear' | 'balancear' | 'programar'
/** Los de práctica: no cierran etapa, se pelean las veces que quieran (PLAN-DUELOS-Y-PRACTICA.md). */
export type PracticaMonigote = 'contador' | 'detective' | 'mago'
export type MonigoteId = EtapaMonigote | PracticaMonigote
export type MarcaMonigote = `mono-${MonigoteId}`

export const marcaMonigote = (id: MonigoteId): MarcaMonigote => `mono-${id}`

/** Lo que devolvió la consulta del alumno, ya leído. */
export interface Respuesta {
  columnas: string[]
  filas: unknown[][]
}

export interface Contexto {
  /** El mazo tal como está. */
  cartas: Fila[]
  columnas: string[]
  /** Las columnas que inventó el alumno (bateria, sabor…). */
  inventadas: string[]
}

interface AtaqueBase {
  /** Lo que grita el monigote (corto). */
  grito: string
  /** La consigna: una línea. Entre `backticks` va código. */
  pide: string
  /** Plantilla con huecos ___ que se carga en el editor. */
  plantilla: (c: Contexto) => string
  /** Lo que tiene que tener el código (así no se gana con otro que dé lo mismo). */
  requiere: { re: RegExp; falta: string }[]
}

export interface AtaqueSql extends AtaqueBase {
  lang: 'sql'
  /** Consulta correcta: lo que devuelva sobre el mazo es la respuesta esperada. */
  referencia?: (c: Contexto) => string
  /** Si la consigna no pide orden, las filas se comparan en cualquier orden. */
  sinOrden?: boolean
  /** Para consignas abiertas: devuelve qué falta, o null si está bien. */
  chequeo?: (r: Respuesta, c: Contexto) => string | null
  /** Qué carta pega: la de la primera fila de la respuesta, o una del mazo. */
  golpe: 'respuesta' | 'mazo'
}

export interface AtaquePython extends AtaqueBase {
  lang: 'python'
  /** Lo que puede imprimir con este mazo (más de una opción si hay empate). */
  esperado: (c: Contexto) => string[]
  /** La carta que pega (`linea` = lo último que imprimió). */
  golpe: (c: Contexto, linea: string) => Fila | null
}

export type AtaqueMonigote = AtaqueSql | AtaquePython

export interface Monigote {
  id: MonigoteId
  nombre: string
  /** Lo que dice al aparecer. */
  entrada: string
  /** Lo que dice al caer. */
  derrota: string
  ataques: AtaqueMonigote[]
}

const contiene = (cols: string[], c: string) => cols.some((x) => x.toLowerCase() === c.toLowerCase())
const poderDe = (f: Fila) => leerPoder(f.poder) ?? 0
const texto = (v: unknown) => String(v ?? '').trim()

/** La carta más fuerte (la primera si hay empate, como ORDER BY poder DESC). */
const masFuerte = (c: Contexto): Fila | null =>
  c.cartas.reduce<Fila | null>((m, f) => (!m || poderDe(f) > poderDe(m) ? f : m), null)
const poderMax = (c: Contexto) => Math.max(0, ...c.cartas.map(poderDe))

/** Encuentra la carta del mazo que corresponde a una fila de la respuesta (por id o por nombre). */
function cartaDeFila(r: Respuesta, fila: unknown[], cartas: Fila[]): Fila | null {
  const iId = r.columnas.findIndex((c) => c.toLowerCase() === 'id')
  if (iId >= 0) {
    const f = cartas.find((x) => String(x.id) === String(fila[iId]))
    if (f) return f
  }
  const iNom = r.columnas.findIndex((c) => c.toLowerCase() === 'nombre')
  if (iNom >= 0) {
    const f = cartas.find((x) => texto(x.nombre) === texto(fila[iNom]))
    if (f) return f
  }
  return null
}

// ─── CREAR: Monigote de Paja ─────────────────────────────────────────────────

const PAJA: Monigote = {
  id: 'crear',
  nombre: 'Monigote de Paja',
  entrada: '¿Conocés tu mazo?',
  derrota: 'Me dejaste hecho paja.',
  ataques: [
    {
      lang: 'sql',
      grito: '¡No sabés cuántas tenés!',
      pide: 'Contá tus cartas con `COUNT(*)`.',
      plantilla: () => 'SELECT ___(*)\nFROM cartas;',
      requiere: [{ re: /\bCOUNT\s*\(/i, falta: 'Para contar se usa COUNT(*).' }],
      referencia: () => 'SELECT COUNT(*) FROM cartas',
      golpe: 'mazo',
    },
    {
      lang: 'sql',
      grito: '¡A que no encontrás un color!',
      pide: 'Mostrá las cartas de un color que tengas.',
      plantilla: () => "SELECT nombre, color\nFROM cartas\nWHERE color = '___';",
      requiere: [
        { re: /\bWHERE\b/i, falta: 'Para elegir un color hace falta un WHERE.' },
        { re: /\bcolor\b/i, falta: 'El WHERE tiene que preguntar por el color.' },
      ],
      chequeo: (r, c) => {
        if (!r.filas.length) return 'No trajo ninguna carta. Fijate que el color esté escrito igual que en tu tabla.'
        const halladas = r.filas.map((f) => cartaDeFila(r, f, c.cartas))
        if (halladas.some((x) => !x)) return 'Pedí también el nombre (SELECT nombre, …).'
        const colores = new Set(halladas.map((x) => texto(x!.color).toLowerCase()))
        if (colores.size > 1) return 'Trajo más de un color. Pedí uno solo.'
        const todas = c.cartas.filter((x) => texto(x.color).toLowerCase() === [...colores][0]).length
        if (todas !== r.filas.length) return `Faltan cartas: de ese color tenés ${todas}.`
        return null
      },
      golpe: 'respuesta',
    },
    {
      lang: 'sql',
      grito: '¡Esa columna tuya no existe!',
      pide: 'Mostrá el nombre y tu columna inventada.',
      // El hueco es la columna: la tiene que recordar y escribir él.
      plantilla: () => 'SELECT nombre, ___\nFROM cartas;',
      requiere: [{ re: /\bnombre\b/i, falta: 'Pedí también el nombre.' }],
      chequeo: (r, c) => {
        if (!contiene(r.columnas, 'nombre')) return 'Pedí también el nombre.'
        if (c.inventadas.length && !c.inventadas.some((x) => contiene(r.columnas, x))) return `Falta tu columna: ${c.inventadas.join(' o ')}.`
        if (r.filas.length !== c.cartas.length) return `Tienen que salir tus ${c.cartas.length} cartas. ¿Sobra un WHERE?`
        return null
      },
      golpe: 'respuesta',
    },
  ],
}

// ─── BALANCEAR: Monigote Balanza ─────────────────────────────────────────────

const BALANZA: Monigote = {
  id: 'balancear',
  nombre: 'Monigote Balanza',
  entrada: '¿Tu mazo está parejo?',
  derrota: 'Ok, está balanceado.',
  ataques: [
    {
      lang: 'sql',
      grito: '¡Te pasaste de 30!',
      pide: 'Sumá el poder de tu mazo con `SUM`.',
      plantilla: () => 'SELECT ___(poder)\nFROM cartas;',
      requiere: [{ re: /\bSUM\s*\(\s*poder\s*\)/i, falta: 'Para sumar el poder se usa SUM(poder).' }],
      referencia: () => 'SELECT SUM(poder) FROM cartas',
      golpe: 'mazo',
    },
    {
      lang: 'sql',
      grito: '¡Tenés una común rota!',
      pide: 'Buscá comunes con más de 5 de poder.',
      plantilla: () => "SELECT nombre, poder\nFROM cartas\nWHERE rareza = '___' AND poder > ___;",
      requiere: [
        { re: /\bWHERE\b/i, falta: 'Para buscar hace falta un WHERE.' },
        { re: /rareza\s*=\s*'comun'/i, falta: "Preguntá por rareza = 'comun'." },
        { re: /poder\s*>\s*5\b/i, falta: 'Preguntá por poder > 5.' },
      ],
      referencia: () => "SELECT nombre, poder FROM cartas WHERE rareza = 'comun' AND poder > 5",
      golpe: 'mazo',
    },
    {
      lang: 'sql',
      grito: '¡Tu mejor carta es débil!',
      pide: 'Ordená tu mazo de la más fuerte a la más débil.',
      plantilla: () => 'SELECT nombre, poder\nFROM cartas\nORDER BY poder ___;',
      requiere: [{ re: /ORDER\s+BY\s+poder\s+DESC/i, falta: 'De mayor a menor es ORDER BY poder DESC.' }],
      chequeo: (r, c) => {
        if (r.filas.length !== c.cartas.length) return `Tienen que salir tus ${c.cartas.length} cartas.`
        const primera = r.filas[0] ? cartaDeFila(r, r.filas[0], c.cartas) : null
        if (!primera) return 'Pedí también el nombre.'
        const mf = masFuerte(c)
        return mf && poderDe(primera) === poderDe(mf) ? null : 'La primera tiene que ser la más fuerte.'
      },
      golpe: 'respuesta',
    },
  ],
}

// ─── PROGRAMAR: Monigote Robot (Python con mi_reino) ─────────────────────────

const MAZO_FUERTE = 'mazo = mi_reino("""\n    SELECT *\n    FROM cartas\n    ORDER BY poder DESC\n""")\n'

const ROBOT: Monigote = {
  id: 'programar',
  nombre: 'Monigote Robot',
  entrada: 'Bip. ¿Sabés programar?',
  derrota: 'Bip… bop… apagado.',
  ataques: [
    {
      lang: 'python',
      grito: '¡No sabés cuál es tu mejor carta!',
      pide: 'Imprimí el nombre de tu carta más fuerte.',
      plantilla: () => `${MAZO_FUERTE}mejor = mazo[0]\nprint(mejor["___"])`,
      requiere: [{ re: /\bprint\s*\(/, falta: 'Usá print para mostrarlo.' }],
      // Con empate, cualquiera de las más fuertes vale (SQLite no fija el orden).
      esperado: (c) => c.cartas.filter((f) => poderDe(f) === poderMax(c)).map((f) => texto(f.nombre)),
      golpe: (c, linea) => c.cartas.find((f) => texto(f.nombre) === linea) ?? masFuerte(c),
    },
    {
      lang: 'python',
      grito: '¡Contá tus comunes, si podés!',
      pide: 'Contá con un `for` cuántas comunes tenés.',
      plantilla: () => `${MAZO_FUERTE}total = 0\nfor fila in mazo:\n    if fila["rareza"] == "___":\n        total = total + 1\nprint(total)`,
      requiere: [
        { re: /\bfor\b/, falta: 'Recorré el mazo con un for.' },
        { re: /\bif\b/, falta: 'Adentro del for, un if que mire la rareza.' },
      ],
      esperado: (c) => [String(c.cartas.filter((f) => texto(f.rareza).toLowerCase() === 'comun').length)],
      golpe: (c) => c.cartas.find((f) => texto(f.rareza).toLowerCase() === 'comun') ?? c.cartas[0] ?? null,
    },
    {
      lang: 'python',
      grito: '¡Tu barra de poder no existe!',
      pide: 'Dibujá la barra de poder de tu mejor carta.',
      plantilla: () => `${MAZO_FUERTE}mejor = mazo[0]\nprint("#" * mejor["___"])`,
      requiere: [{ re: /"#"\s*\*|'#'\s*\*/, falta: 'La barra es "#" * el poder.' }],
      esperado: (c) => ['#'.repeat(poderMax(c))],
      golpe: masFuerte,
    },
  ],
}

// ─── PRÁCTICA: tres monigotes más, para quien termina antes ──────────────────
// No cierran etapa ni frenan nada: aparecen con CREAR ✓ (ya hay cartas) y se
// pelean las veces que quieran. Repasan temas del Acto III sobre el mazo propio.

const MAZO_TODO = 'mazo = mi_reino("SELECT * FROM cartas")\n'
const poderMin = (c: Contexto) => Math.min(...c.cartas.map(poderDe))
const inicial = (v: unknown) => texto(v).charAt(0).toLowerCase()

const CONTADOR: Monigote = {
  id: 'contador',
  nombre: 'Monigote Contador',
  entrada: '¿Sabés hacer cuentas con tu mazo?',
  derrota: 'Perdí la cuenta…',
  ataques: [
    {
      lang: 'sql',
      grito: '¡No sabés cuántas tenés de cada color!',
      pide: 'Contá tus cartas de cada color con `GROUP BY`.',
      plantilla: () => 'SELECT color, ___(*)\nFROM cartas\nGROUP BY ___;',
      requiere: [
        { re: /\bCOUNT\s*\(/i, falta: 'Para contar se usa COUNT(*).' },
        { re: /GROUP\s+BY\s+color\b/i, falta: 'Para separar por color: GROUP BY color.' },
      ],
      referencia: () => 'SELECT color, COUNT(*) FROM cartas GROUP BY color',
      sinOrden: true,
      golpe: 'mazo',
    },
    {
      lang: 'sql',
      grito: '¡Tu mazo es un promedio!',
      pide: 'Calculá el poder promedio con `AVG`.',
      plantilla: () => 'SELECT ___(poder)\nFROM cartas;',
      requiere: [{ re: /\bAVG\s*\(\s*poder\s*\)/i, falta: 'El promedio es AVG(poder).' }],
      referencia: () => 'SELECT AVG(poder) FROM cartas',
      golpe: 'mazo',
    },
    {
      lang: 'sql',
      grito: '¡Las raras no suman nada!',
      pide: 'Sumá el poder de cada rareza.',
      plantilla: () => 'SELECT rareza, SUM(poder)\nFROM cartas\nGROUP BY ___;',
      requiere: [
        { re: /\bSUM\s*\(\s*poder\s*\)/i, falta: 'Para sumar el poder: SUM(poder).' },
        { re: /GROUP\s+BY\s+rareza\b/i, falta: 'Para separar por rareza: GROUP BY rareza.' },
      ],
      referencia: () => 'SELECT rareza, SUM(poder) FROM cartas GROUP BY rareza',
      sinOrden: true,
      golpe: 'mazo',
    },
  ],
}

const DETECTIVE: Monigote = {
  id: 'detective',
  nombre: 'Monigote Detective',
  entrada: 'Tengo pistas. ¿Y vos?',
  derrota: 'Caso cerrado.',
  ataques: [
    {
      lang: 'sql',
      grito: '¡Escondí las del medio!',
      pide: 'Buscá las cartas con poder entre 3 y 6 con `BETWEEN`.',
      plantilla: () => 'SELECT nombre, poder\nFROM cartas\nWHERE poder BETWEEN ___ AND ___;',
      requiere: [{ re: /poder\s+BETWEEN\s+3\s+AND\s+6\b/i, falta: 'Entre 3 y 6: WHERE poder BETWEEN 3 AND 6.' }],
      referencia: () => 'SELECT nombre, poder FROM cartas WHERE poder BETWEEN 3 AND 6',
      sinOrden: true,
      golpe: 'respuesta',
    },
    {
      lang: 'sql',
      grito: '¡A que no encontrás una letra!',
      pide: "Buscá con `LIKE` las cartas que empiezan con una letra que tengas.",
      plantilla: () => "SELECT nombre\nFROM cartas\nWHERE nombre LIKE '___%';",
      requiere: [
        { re: /nombre\s+LIKE\b/i, falta: 'Preguntá por el nombre con LIKE.' },
        { re: /LIKE\s*'[^'%_]%'/i, falta: "Una sola letra y después %, por ejemplo 'T%'." },
      ],
      chequeo: (r, c) => {
        if (!r.filas.length) return 'No trajo ninguna. Probá con la primera letra de una de tus cartas.'
        const halladas = r.filas.map((f) => cartaDeFila(r, f, c.cartas))
        if (halladas.some((x) => !x)) return 'Pedí el nombre (SELECT nombre).'
        const letras = new Set(halladas.map((x) => inicial(x!.nombre)))
        if (letras.size > 1) return 'Trajo cartas de más de una letra.'
        const todas = c.cartas.filter((x) => inicial(x.nombre) === [...letras][0]).length
        if (todas !== r.filas.length) return `Faltan cartas: con esa letra tenés ${todas}.`
        return null
      },
      golpe: 'respuesta',
    },
    {
      lang: 'sql',
      grito: '¡Tus más débiles se escondieron!',
      pide: 'Mostrá tus 2 cartas más débiles con `ORDER BY` y `LIMIT`.',
      plantilla: () => 'SELECT nombre, poder\nFROM cartas\nORDER BY poder\nLIMIT ___;',
      requiere: [
        { re: /ORDER\s+BY\s+poder(\s+ASC)?\s+LIMIT\s+2\b/i, falta: 'De menor a mayor (sin DESC) y LIMIT 2.' },
      ],
      chequeo: (r, c) => {
        if (r.filas.length !== 2) return 'Tienen que salir 2 cartas.'
        const halladas = r.filas.map((f) => cartaDeFila(r, f, c.cartas))
        if (halladas.some((x) => !x)) return 'Pedí también el nombre.'
        const menores = c.cartas.map(poderDe).sort((x, y) => x - y).slice(0, 2)
        const suyas = halladas.map((x) => poderDe(x!)).sort((x, y) => x - y)
        return suyas[0] === menores[0] && suyas[1] === menores[1] ? null : 'Esas no son las más débiles.'
      },
      golpe: 'respuesta',
    },
  ],
}

const MAGO: Monigote = {
  id: 'mago',
  nombre: 'Monigote Mago',
  entrada: 'Mis hechizos son de Python.',
  derrota: 'Se me cayó la varita.',
  ataques: [
    {
      lang: 'python',
      grito: '¡No sabés cuánto suma tu mazo!',
      pide: 'Sumá el poder de todas tus cartas con un `for`.',
      plantilla: () => `${MAZO_TODO}total = 0\nfor fila in mazo:\n    total = total + fila["___"]\nprint(total)`,
      requiere: [
        { re: /\bfor\b/, falta: 'Recorré el mazo con un for.' },
        { re: /^(?![\s\S]*\bSUM\s*\()/i, falta: 'Acá la suma la hace el for, sin SUM.' },
      ],
      esperado: (c) => [String(c.cartas.reduce((s, f) => s + poderDe(f), 0))],
      golpe: (c) => masFuerte(c),
    },
    {
      lang: 'python',
      grito: '¡Ninguna carta es fuerte!',
      pide: 'Completá `es_fuerte` (5 o más de poder) y contá cuántas lo son.',
      plantilla: () => `${MAZO_TODO}\ndef es_fuerte(fila):\n    return fila["poder"] >= ___\n\nfuertes = 0\nfor fila in mazo:\n    if es_fuerte(fila):\n        fuertes = fuertes + 1\nprint(fuertes)`,
      requiere: [
        { re: /\bdef\s+es_fuerte\s*\(/, falta: 'Falta la función: def es_fuerte(fila):' },
        { re: /\bfor\b/, falta: 'Recorré el mazo con un for.' },
      ],
      esperado: (c) => [String(c.cartas.filter((f) => poderDe(f) >= 5).length)],
      golpe: (c) => c.cartas.find((f) => poderDe(f) >= 5) ?? masFuerte(c),
    },
    {
      lang: 'python',
      grito: '¡Tu carta más débil es invisible!',
      pide: 'Buscá tu carta más débil con un `for` y un `if`.',
      plantilla: () => `${MAZO_TODO}debil = mazo[0]\nfor fila in mazo:\n    if fila["poder"] ___ debil["poder"]:\n        debil = fila\nprint(debil["nombre"])`,
      requiere: [
        { re: /\bfor\b/, falta: 'Recorré el mazo con un for.' },
        { re: /\bif\b/, falta: 'Adentro del for, un if que compare el poder.' },
        { re: /^(?![\s\S]*ORDER\s+BY)/i, falta: 'Acá buscala con el for, sin ORDER BY.' },
      ],
      esperado: (c) => c.cartas.filter((f) => poderDe(f) === poderMin(c)).map((f) => texto(f.nombre)),
      golpe: (c, linea) => c.cartas.find((f) => texto(f.nombre) === linea) ?? null,
    },
  ],
}

export const MONIGOTES: Record<EtapaMonigote, Monigote> = { crear: PAJA, balancear: BALANZA, programar: ROBOT }

export const PRACTICA: Record<PracticaMonigote, Monigote> = { contador: CONTADOR, detective: DETECTIVE, mago: MAGO }
export const PRACTICA_IDS = Object.keys(PRACTICA) as PracticaMonigote[]

/** Cualquier monigote por su id (de etapa o de práctica). */
export const monigotePorId = (id: MonigoteId): Monigote => (id in MONIGOTES ? MONIGOTES[id as EtapaMonigote] : PRACTICA[id as PracticaMonigote])

/** El monigote de un capítulo de la guía (PELEAR no tiene: ya pelea contra la CPU). */
export const monigoteDe = (capitulo: string): Monigote | undefined =>
  Object.prototype.hasOwnProperty.call(MONIGOTES, capitulo) ? MONIGOTES[capitulo as EtapaMonigote] : undefined

// ─── Validar un ataque ───────────────────────────────────────────────────────

export interface ResultadoAtaque {
  ok: boolean
  /** Lo que explica Rodolfo cuando no pega (con calma). */
  motivo?: string
  respuesta?: Respuesta
  /** La carta que se da vuelta y le pega. */
  carta?: Fila | null
}

export function contextoDe(db: Database): Contexto | null {
  const t = leerTablaCartas(db)
  if (!t) return null
  return {
    cartas: t.filas,
    columnas: t.columnas,
    inventadas: t.columnas.filter((c) => !(COLUMNAS_FIJAS as readonly string[]).includes(c.toLowerCase())),
  }
}

const sinComentarios = (s: string) => s.replace(/--[^\n]*/g, ' ').trim()

const ultima = (res: QueryExecResult[]): Respuesta => {
  const r = res[res.length - 1]
  return r ? { columnas: r.columns, filas: r.values } : { columnas: [], filas: [] }
}

const igual = (a: unknown[][], b: unknown[][]) =>
  a.length === b.length && a.every((f, i) => f.length === b[i].length && f.every((v, j) => String(v) === String(b[i][j])))

/** Igual, pero sin importar el orden de las filas. */
const igualSinOrden = (a: unknown[][], b: unknown[][]) => {
  const clave = (f: unknown[]) => JSON.stringify(f.map(String))
  return igual(a.map((f) => [clave(f)]).sort(), b.map((f) => [clave(f)]).sort())
}

/** Lo que se revisa antes de correr: huecos y palabras que tienen que estar. */
function antesDeCorrer(ataque: AtaqueMonigote, codigo: string): string | null {
  if (!codigo.trim()) return 'Escribí tu código y atacá.'
  if (/___/.test(codigo)) return 'Todavía hay un hueco ___ para completar.'
  for (const q of ataque.requiere) if (!q.re.test(codigo)) return q.falta
  return null
}

/** SQL: corre la consulta del alumno sobre su mazo (solo SELECT) y dice si el golpe entra. */
export function revisarAtaque(ataque: AtaqueSql, db: Database, codigo: string, nAtaque = 0): ResultadoAtaque {
  const ctx = contextoDe(db)
  if (!ctx) return { ok: false, motivo: 'Todavía no tenés la tabla cartas.' }
  const stmts = sentencias(codigo).map(sinComentarios).filter(Boolean)
  // Solo SELECT (un WITH puede esconder un DELETE).
  if (stmts.some((s) => !/^SELECT\b/i.test(s))) {
    return { ok: false, motivo: 'Al monigote se le gana con preguntas: usá SELECT. Tu mazo no se toca acá.' }
  }
  const antes = antesDeCorrer(ataque, stmts.join(';\n'))
  if (antes) return { ok: false, motivo: antes }

  let r: Respuesta
  try {
    r = ultima(db.exec(stmts.join(';\n')))
  } catch (e) {
    return { ok: false, motivo: e instanceof Error ? e.message : String(e) }
  }

  if (ataque.referencia) {
    const esperada = ultima(db.exec(ataque.referencia(ctx)))
    if (!(ataque.sinOrden ? igualSinOrden : igual)(r.filas, esperada.filas)) return { ok: false, respuesta: r, motivo: 'Casi: tu mazo responde otra cosa. Revisá la consulta.' }
  }
  if (ataque.chequeo) {
    const falta = ataque.chequeo(r, ctx)
    if (falta) return { ok: false, respuesta: r, motivo: falta }
  }

  const desdeRespuesta = ataque.golpe === 'respuesta' && r.filas[0] ? cartaDeFila(r, r.filas[0], ctx.cartas) : null
  const carta = desdeRespuesta ?? ctx.cartas[nAtaque % Math.max(1, ctx.cartas.length)] ?? null
  return { ok: true, respuesta: r, carta }
}

/** Python, antes de correr: null si se puede correr, o qué falta. */
export function revisarAntesPython(ataque: AtaquePython, codigo: string): string | null {
  return antesDeCorrer(ataque, codigo)
}

/** Python, después de correr: compara lo que imprimió con lo que da su mazo. */
export function revisarSalidaPython(ataque: AtaquePython, ctx: Contexto, salida: string, error: string | null): ResultadoAtaque {
  if (error) return { ok: false, motivo: error }
  const lineas = salida.split('\n').map((l) => l.trim()).filter(Boolean)
  if (!lineas.length) return { ok: false, motivo: 'No imprimió nada. ¿Falta el print?' }
  const linea = lineas[lineas.length - 1]
  if (!ataque.esperado(ctx).map((x) => x.trim()).includes(linea)) return { ok: false, motivo: 'Casi: con tu mazo tiene que salir otra cosa. Revisá el hueco.' }
  return { ok: true, carta: ataque.golpe(ctx, linea) }
}
