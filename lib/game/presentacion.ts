// ─── La presentación del QR (/presentacion) ─────────────────────────────────
// Una secuencia de escenas que avanza sola (proyector y celulares). Los números
// salen de una foto congelada, `public/presentacion.json`, que el docente
// exporta desde /admin/presentacion: la página es pública y no usa cuentas,
// así que nunca consulta la base. Solo totales por turno, nunca nombres.

import { CHEST_STICKERS } from '@/lib/game/chest-stickers'
import { SECRET_BOSSES } from '@/lib/game/secret/bosses'
import { BOSSES } from '@/lib/game/bosses'

export const FECHA_DESCARGA = '21 de diciembre'

export interface DatosTurno {
  turno: 'mañana' | 'tarde'
  alumnos: number
  /** Jefes distintos que venció al menos un alumno del turno. */
  jefes: number
  /** Total de batallas ganadas (cada alumno, cada jefe). */
  victorias: number
}

export interface DatosPresentacion {
  generado: string
  /** Día de la primera victoria contra el primer jefe (YYYY-MM-DD). */
  inicio: string | null
  alumnos: number
  turnos: DatosTurno[]
  /** Cofres secretos abiertos, sumando a todos los alumnos. */
  cofresSecretos: number
  /** Cuántos alumnos abrieron cada cofre secreto (fotos viejas no lo traen). */
  cofres?: { id: string; abiertos: number }[]
  /** Los jefes que venció al menos un alumno, en el orden del mapa (fotos viejas no lo traen). */
  jefesVencidos?: string[]
  /** Cuántos alumnos vencieron a cada jefe secreto (fotos viejas no lo traen). */
  jefesSecretos?: { id: string; vencidos: number }[]
}

export const COFRES_SECRETOS = CHEST_STICKERS.filter((s) => s.kind === 'secreto').map((s) => s.id)
export const PRIMER_JEFE = 'creeper-formulario'

export interface AlumnoFila { id: string; turno: string | null }
export interface VictoriaFila { user_id: string; boss_id: string; completed_at: string | null }
export interface ExtrasFila { user_id: string; shop: unknown }

/** Cuenta todo a partir de las filas de la base (ya filtradas: sin TEST ni docentes). */
export function calcularPresentacion(
  alumnos: AlumnoFila[], victorias: VictoriaFila[], extras: ExtrasFila[], ahora = new Date(),
): DatosPresentacion {
  const turnoDe = new Map(alumnos.map((a) => [a.id, a.turno]))
  const turnos: DatosTurno[] = (['mañana', 'tarde'] as const).map((turno) => {
    const ids = new Set(alumnos.filter((a) => a.turno === turno).map((a) => a.id))
    const suyas = victorias.filter((v) => ids.has(v.user_id))
    return { turno, alumnos: ids.size, jefes: new Set(suyas.map((v) => v.boss_id)).size, victorias: suyas.length }
  })

  const primeras = victorias
    .filter((v) => v.boss_id === PRIMER_JEFE && v.completed_at && turnoDe.has(v.user_id))
    .map((v) => v.completed_at!)
    .sort()
  const porCofre = new Map(COFRES_SECRETOS.map((id) => [id, 0]))
  const porJefe = new Map(SECRET_BOSSES.map((b) => [b.id, 0]))
  for (const e of extras) {
    if (!turnoDe.has(e.user_id) || !Array.isArray(e.shop)) continue
    const propios = new Set((e.shop as { id?: unknown }[]).map((o) => (typeof o?.id === 'string' ? o.id : '')))
    for (const id of propios) {
      if (porCofre.has(id)) porCofre.set(id, porCofre.get(id)! + 1)
      // Las victorias contra jefes secretos quedan en el mismo registro: "secret:win:<jefe>".
      const jefe = id.startsWith('secret:win:') ? id.slice('secret:win:'.length) : ''
      if (porJefe.has(jefe)) porJefe.set(jefe, porJefe.get(jefe)! + 1)
    }
  }
  const cofres = [...porCofre].map(([id, abiertos]) => ({ id, abiertos }))
  const cofresSecretos = cofres.reduce((n, c) => n + c.abiertos, 0)

  return {
    generado: ahora.toISOString(),
    inicio: primeras[0] ? primeras[0].slice(0, 10) : null,
    alumnos: alumnos.length,
    turnos,
    cofresSecretos,
    cofres,
    jefesVencidos: BOSSES.filter((b) => victorias.some((v) => v.boss_id === b.id && turnoDe.has(v.user_id))).map((b) => b.id),
    jefesSecretos: [...porJefe].map(([id, vencidos]) => ({ id, vencidos })),
  }
}

/** "12 de agosto de 2026" (la fecha se toma como día, sin zona horaria). */
export function fechaLarga(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// ─── Escenas ────────────────────────────────────────────────────────────────

/** Lo que practicaron además del código. Las cuatro primeras las eligió el
 *  docente; las otras salen de lo que hicieron: leer cada error hasta encontrar
 *  la falla, diseñar sus cartas y su avatar, explicarle a un compañero. */
export const HABILIDADES_BLANDAS = [
  'Resolución de problemas',
  'Tolerancia a la frustración',
  'Lógica',
  'Trabajo en equipo',
  'Atención al detalle',
  'Creatividad',
  'Comunicación',
]

export type Escena =
  | { tipo: 'titulo' }
  | { tipo: 'texto'; arriba: string; lineas: string[] }
  | { tipo: 'numero'; arriba: string; numero: number; abajo: string; detalle?: string }
  | { tipo: 'aprendieron'; titulo: string; temas: Tema[] }
  /** Grilla de cubos: la primera ola escribe la pregunta, la segunda la borra y escribe la respuesta. */
  | { tipo: 'cubos'; pregunta: string[]; respuesta: string[]; detalle?: string }
  /** El mapa de jefes: recorre los 4 actos, abre los cofres y muestra lo que tenían. */
  | { tipo: 'mapa'; total: number; cofres: CofreMapa[]; jefes: string[] }
  /** Los jefes secretos, de a uno: el recuadro crece, muestra el dibujo y lo marca X (vencido) o ? (pendiente). */
  | { tipo: 'secretos'; jefes: JefeMapa[] }
  /** Cartas boca abajo: se dan vuelta de a una, crecen y muestran cada jefe vencido y su tema. */
  | { tipo: 'jefes'; jefes: string[] }
  /** Un menú: la barra baja por las habilidades blandas; de vez en cuando una se pixela y se vuelve a armar. */
  /** Glitch, el Arquitecto, y una consola limpia que imprime el agradecimiento, la descarga y el cierre. */
  | { tipo: 'despedida'; fecha: string }
  | { tipo: 'blandas'; pregunta: string; habilidades: string[] }
  /** Una terminal que "presenta" al turno: título grande y una tabla al estilo psql. */
  | { tipo: 'turno'; turno: 'mañana' | 'tarde'; filas: [string, number][] }

export interface Tema { nombre: string; texto: string }
export interface CofreMapa { id: string; acto: string; tema: string; contenido: string; abiertos: number | null }
export interface JefeMapa { id: string; vencidos: number | null }

const ACTOS: Record<string, [string, string]> = {
  python: ['ACTO I', 'PYTHON'], sql: ['ACTO II', 'SQL'], mixed: ['ACTO III', 'EL NEXO'], final: ['ACTO IV', 'FINAL'],
}

/** Los cofres secretos con lo que tenían adentro y cuántas veces se abrieron (null si la foto es vieja). */
export function cofresDelMapa(d: DatosPresentacion): CofreMapa[] {
  return CHEST_STICKERS.filter((s) => s.kind === 'secreto').map((s) => {
    const [acto, tema] = ACTOS[s.act] ?? ['ACTO', s.act.toUpperCase()]
    return { id: s.id, acto, tema, contenido: s.name, abiertos: d.cofres?.find((c) => c.id === s.id)?.abiertos ?? null }
  })
}

/** Lo que aprendieron, en palabras para las familias. Gira en un cilindro:
 *  cada pasada de la presentación frena en 3 temas, la siguiente en los otros 3. */
export const TEMAS: Tema[] = [
  { nombre: 'PYTHON', texto: 'Variables, decisiones y listas: darle órdenes a la computadora.' },
  { nombre: 'SQL', texto: 'Crear tablas, buscar, contar y cambiar datos.' },
  { nombre: 'BUCLES', texto: 'Repetir sin copiar y pegar, con for y while.' },
  { nombre: 'MI REINO', texto: 'Python y SQL juntos: programas con su propia base de datos.' },
  { nombre: 'FUNCIONES', texto: 'Armar sus propias herramientas con def.' },
  { nombre: 'CARTAS', texto: 'Diseñaron y programaron su propio mazo para la arena.' },
]
export const TEMAS_POR_PASADA = 3

/** Los temas donde frena el cilindro en la pasada número `pasada` (0, 1, 2…). */
export function temasDePasada(pasada: number): Tema[] {
  const n = TEMAS.length
  return Array.from({ length: TEMAS_POR_PASADA }, (_, k) => TEMAS[(pasada * TEMAS_POR_PASADA + k) % n])
}

export function armarEscenas(d: DatosPresentacion | null): Escena[] {
  const escenas: Escena[] = [{ tipo: 'titulo' }]
  if (d?.inicio) {
    escenas.push({
      tipo: 'cubos', pregunta: ['¿CUÁNDO', 'EMPEZÓ', 'TODO?'], respuesta: fechaEnCubos(d.inicio),
      detalle: `${d.alumnos} chicos y chicas de 10 a 13 años, en dos turnos.`,
    })
  }
  for (const t of d?.turnos ?? []) {
    if (t.alumnos === 0) continue
    escenas.push({
      tipo: 'turno', turno: t.turno,
      filas: [['programadores', t.alumnos], ['jefes vencidos', t.jefes], ['batallas ganadas', t.victorias]],
    })
  }
  escenas.push({ tipo: 'aprendieron', titulo: '¿Qué aprendieron?', temas: TEMAS })
  if (d && d.cofresSecretos > 0) {
    escenas.push({ tipo: 'mapa', total: d.cofresSecretos, cofres: cofresDelMapa(d), jefes: d.jefesVencidos ?? [] })
    escenas.push({
      tipo: 'secretos',
      jefes: SECRET_BOSSES.map((b) => ({ id: b.id, vencidos: d.jefesSecretos?.find((j) => j.id === b.id)?.vencidos ?? null })),
    })
  }
  if (d?.jefesVencidos?.length) escenas.push({ tipo: 'jefes', jefes: d.jefesVencidos })
  escenas.push({ tipo: 'blandas', pregunta: '¿Qué habilidades blandas practicaron?', habilidades: HABILIDADES_BLANDAS })
  escenas.push({ tipo: 'despedida', fecha: FECHA_DESCARGA })
  return escenas
}

// ─── Letras ASCII grandes (5 filas) ─────────────────────────────────────────

const GLIFOS: Record<string, string[]> = {
  '0': ['###', '# #', '# #', '# #', '###'],
  '1': [' # ', '## ', ' # ', ' # ', '###'],
  '2': ['###', '  #', '###', '#  ', '###'],
  '3': ['###', '  #', ' ##', '  #', '###'],
  '4': ['# #', '# #', '###', '  #', '  #'],
  '5': ['###', '#  ', '###', '  #', '###'],
  '6': ['###', '#  ', '###', '# #', '###'],
  '7': ['###', '  #', ' # ', ' # ', ' # '],
  '8': ['###', '# #', '###', '# #', '###'],
  '9': ['###', '# #', '###', '  #', '###'],
  P: ['###', '# #', '###', '#  ', '#  '],
  Y: ['# #', '# #', ' # ', ' # ', ' # '],
  C: ['###', '#  ', '#  ', '#  ', '###'],
  R: ['###', '# #', '## ', '# #', '# #'],
  A: [' # ', '# #', '###', '# #', '# #'],
  F: ['###', '#  ', '## ', '#  ', '#  '],
  T: ['###', ' # ', ' # ', ' # ', ' # '],
  ' ': ['  ', '  ', '  ', '  ', '  '],
}

/** Texto en letras grandes hechas de caracteres. Cada píxel son 2 caracteres
 *  (un carácter de letra fija es más alto que ancho: así queda cuadrado). */
export function letrasGrandes(texto: string, lleno = '#'): string {
  const filas = ['', '', '', '', '']
  for (const ch of texto.toUpperCase()) {
    const g = GLIFOS[ch] ?? GLIFOS[' ']
    for (let i = 0; i < 5; i++) {
      const fila = [...g[i]].map((c) => (c === '#' ? lleno + lleno : '  ')).join('')
      filas[i] += (filas[i] ? '  ' : '') + fila
    }
  }
  return filas.join('\n')
}

// ─── Texto en la grilla de cubos ────────────────────────────────────────────
// Una letra por cubo: cada renglón va centrado en la grilla.

const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE']

/** "2026-09-03" → ['3 DE', 'SEPTIEMBRE', '2026']. */
export function fechaEnCubos(iso: string): string[] {
  const [y, m, d] = iso.split('-').map(Number)
  return [`${d} DE`, MESES[m - 1], String(y)]
}

/** Tamaño de grilla que entra para todos los textos, con un borde de cubos vacíos. */
export function grillaPara(...textos: string[][]): { cols: number; filas: number } {
  const todas = textos.flat()
  return {
    cols: Math.max(...todas.map((l) => [...l].length)) + 2,
    filas: Math.max(...textos.map((t) => t.length)) + 2,
  }
}

/** Las letras centradas en la grilla ('' = cubo vacío). */
export function letrasEnGrilla(lineas: string[], cols: number, filas: number): string[][] {
  const g = Array.from({ length: filas }, () => Array<string>(cols).fill(''))
  const y0 = Math.floor((filas - lineas.length) / 2)
  lineas.forEach((l, k) => {
    const letras = [...l.toUpperCase()]
    const x0 = Math.floor((cols - letras.length) / 2)
    letras.forEach((ch, x) => { if (g[y0 + k] && ch !== ' ') g[y0 + k][x0 + x] = ch })
  })
  return g
}

// ─── Tabla al estilo psql ───────────────────────────────────────────────────

/** Arma las líneas de una tabla como la imprime psql: encabezado centrado,
 *  texto a la izquierda, números a la derecha y "(N filas)" al final. */
export function tablaPsql(cabecera: string[], filas: (string | number)[][]): string[] {
  const anchos = cabecera.map((c, k) => Math.max(c.length, ...filas.map((f) => String(f[k]).length)))
  const centrar = (t: string, w: number) => {
    const izq = Math.floor((w - t.length) / 2)
    return ' '.repeat(izq) + t + ' '.repeat(w - t.length - izq)
  }
  const celda = (v: string | number, w: number) => (typeof v === 'number' ? String(v).padStart(w) : v.padEnd(w))
  const linea = (cs: string[]) => cs.map((c) => ` ${c} `).join('|').replace(/\s+$/, '')
  return [
    linea(cabecera.map((c, k) => centrar(c, anchos[k]))),
    anchos.map((w) => '-'.repeat(w + 2)).join('+'),
    ...filas.map((f) => linea(f.map((v, k) => celda(v, anchos[k])))),
    `(${filas.length} ${filas.length === 1 ? 'fila' : 'filas'})`,
  ]
}

