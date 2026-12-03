// ─── Mejoras: práctica opcional para pulir el mazo ─────────────────────────
// Para quien termina antes. Seis misiones con lo del Acto III (GROUP BY, AVG,
// CREATE/INSERT, UPDATE con WHERE, Python que lee el mazo). Ninguna da poder:
// lo que dan se ve (un radar en la mesa, un grito en la arena, una frase en la
// muestra), así el torneo sigue parejo.
// Las de SQL se abren al terminar BALANCEAR; las de Python, con carta() andando.
// Puro (sin React): se prueba en tests/cartas/mejoras.test.ts.

import type { Database } from 'sql.js'
import type { TableDiff } from '@/lib/game/executor/sql-runner'
import type { Marcas } from './guia'

export type MejoraId = 'radar' | 'gritos' | 'ajuste' | 'presentador' | 'informe' | 'lujo'

export interface Mejora {
  id: MejoraId
  lang: 'sql' | 'python'
  titulo: string
  /** Una línea: qué escribir y qué se gana. */
  pide: string
  /** Para la Planificación: qué practican (corto) y qué ganan. */
  practica: string
  premio: string
  pista: string
  /** Se agrega al final del editor al abrirla (nunca pisa lo escrito). */
  plantilla: string
  /** Lo que va en cada hueco ___, en orden: la solución que muestra el docente. */
  respuestas: string[]
}

export const MEJORAS: Mejora[] = [
  {
    id: 'radar',
    practica: 'GROUP BY · AVG',
    premio: 'un radar en la mesa',
    lang: 'sql',
    titulo: 'El radar',
    respuestas: ['color', 'poder'],
    pide: 'Contá tus cartas por color con GROUP BY y sacá el poder promedio con AVG. Tu mesa gana un radar.',
    pista: 'GROUP BY junta las filas que tienen el mismo valor en esa columna. AVG va con la columna de los números.',
    plantilla: `-- MEJORA · El radar --
SELECT color, COUNT(*)
FROM cartas
GROUP BY ___;

SELECT AVG(___) FROM cartas;`,
  },
  {
    id: 'gritos',
    practica: 'CREATE TABLE · INSERT',
    premio: 'un grito en la arena',
    lang: 'sql',
    titulo: 'Gritos de batalla',
    respuestas: ["¡A la carga!"],
    pide: 'Creá la tabla gritos y dale una frase a cada carta. La grita cuando gana una ronda.',
    pista: 'Un INSERT por carta. El id_carta es el id de la carta en tu tabla cartas.',
    plantilla: `-- MEJORA · Gritos de batalla --
CREATE TABLE IF NOT EXISTS gritos (
  id_carta INTEGER,
  frase TEXT
);
INSERT INTO gritos (id_carta, frase) VALUES (1, '___');`,
  },
  {
    id: 'ajuste',
    practica: 'UPDATE con WHERE',
    premio: 'pulir el balance',
    lang: 'sql',
    titulo: 'Ajuste fino',
    respuestas: ['rayas'],
    pide: 'Con un solo UPDATE y un WHERE, cambiá varias cartas a la vez sin pasarte del presupuesto.',
    pista: 'El WHERE elige a qué cartas les toca: por color, por rareza o por tipo. Si te pasás de 30, probá con poder - 1.',
    plantilla: `-- MEJORA · Ajuste fino --
UPDATE cartas
SET poder = poder + 1
WHERE color = '___';`,
  },
  {
    id: 'presentador',
    practica: 'def · return · str()',
    premio: 'su frase en la muestra',
    lang: 'python',
    titulo: 'Presentador',
    respuestas: ['color'],
    pide: 'Escribí describir(fila): una frase con el nombre, la rareza, el color y el poder. En la muestra presenta a cada carta.',
    pista: 'El poder es un número: para pegarlo a un texto, str(fila["poder"]).',
    plantilla: `# --- MEJORA · Presentador ---
def describir(fila):
    return fila["nombre"] + ", " + fila["rareza"] + " de " + fila["___"] + ", poder " + str(fila["poder"])`,
  },
  {
    id: 'informe',
    practica: 'for · if · diccionario',
    premio: 'Python = SQL',
    lang: 'python',
    titulo: 'Python contra SQL',
    respuestas: ['1'],
    pide: 'Contá tus cartas por color con un for, sin SQL. Tiene que dar lo mismo que el GROUP BY.',
    pista: 'La primera vez que aparece un color, su cuenta arranca en 1. Probala con print(contar_colores(mi_reino("SELECT * FROM cartas"))).',
    plantilla: `# --- MEJORA · Python contra SQL ---
def contar_colores(mazo):
    cuenta = {}
    for c in mazo:
        color = c["color"]
        if color in cuenta:
            cuenta[color] = cuenta[color] + 1
        else:
            cuenta[color] = ___
    return cuenta`,
  },
  {
    id: 'lujo',
    practica: 'diccionarios · .get()',
    premio: 'su carta en la muestra',
    lang: 'python',
    titulo: 'Carta de lujo',
    respuestas: ['color'],
    pide: 'Mejorá carta(fila): un borde distinto por rareza y un símbolo por color. Así se ve en la muestra.',
    pista: 'MARCOS y SIMBOLOS son diccionarios: con .get(clave, otro) sacás el valor (y si no está, usa el otro).',
    plantilla: `# --- MEJORA · Carta de lujo ---
MARCOS = {"comun": "-", "rara": "=", "epica": "*", "legendaria": "#"}
SIMBOLOS = {"liso": ".", "rayas": "|", "damero": "+", "ondas": "~"}

def carta(fila):
    borde = MARCOS.get(fila["rareza"], "-") * 18
    simbolo = SIMBOLOS.get(fila["___"], ".")
    medio = simbolo + " " + fila["nombre"] + " " + "#" * fila["poder"]
    return borde + "\\n" + medio + "\\n" + borde`,
  },
]

export const MEJORA: Record<MejoraId, Mejora> = Object.fromEntries(MEJORAS.map((m) => [m.id, m])) as Record<MejoraId, Mejora>

/** La marca que deja cada mejora en proyecto.pasos (el radar tiene dos mitades). */
export type MarcaMejora = 'mej-radar-grupo' | 'mej-radar-prom' | 'mej-ajuste' | 'mej-presentador' | 'mej-informe' | 'mej-lujo'

export type EstadoMejora = 'pendiente' | 'medio' | 'hecho'

// ─── SQL ─────────────────────────────────────────────────────────────────────

const sinComentarios = (s: string) => s.replace(/--[^\n]*/g, ' ').trim()

/** Filas de una consulta como texto (para comparar sin importar el orden). */
function filasDe(db: Database, sql: string): string[] | null {
  try {
    const r = db.exec(sql)
    const last = r[r.length - 1]
    if (!last) return []
    return last.values.map((v) => v.map((x) => (typeof x === 'number' ? String(Math.round(x * 100) / 100) : String(x))).join('|')).sort()
  } catch {
    return null
  }
}

const mismas = (a: string[] | null, b: string[] | null) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i])

/** Lo que gana una consulta que salió bien: las dos mitades del radar. */
export function marcasMejoraSql(db: Database, stmt: string): Partial<Record<MarcaMejora, true>> {
  const s = sinComentarios(stmt)
  if (!/^SELECT\b/i.test(s) || !/\bFROM\s+["`[]?cartas\b/i.test(s)) return {}
  const out: Partial<Record<MarcaMejora, true>> = {}
  if (/\bGROUP\s+BY\b/i.test(s) && mismas(filasDe(db, s), filasDe(db, 'SELECT color, COUNT(*) FROM cartas GROUP BY color'))) out['mej-radar-grupo'] = true
  if (/\bAVG\s*\(/i.test(s) && mismas(filasDe(db, s), filasDe(db, 'SELECT AVG(poder) FROM cartas'))) out['mej-radar-prom'] = true
  return out
}

/** Ajuste fino: un UPDATE con WHERE sobre cartas que cambió 2 o más cartas. */
export function esAjusteFino(applied: string[], changes: TableDiff[]): boolean {
  const update = applied.some((x) => {
    const s = sinComentarios(x)
    return /^UPDATE\s+["`[]?cartas\b/i.test(s) && /\bWHERE\b/i.test(s)
  })
  if (!update) return false
  const cartas = changes.find((c) => c.name.toLowerCase() === 'cartas')
  return (cartas?.rows.filter((r) => r.state === 'changed').length ?? 0) >= 2
}

/** La tabla gritos del alumno: frase por id de carta ({} si no existe). */
export function leerGritos(db: Database): Record<string, string> {
  try {
    const r = db.exec('SELECT * FROM gritos')[0]
    if (!r) return {}
    const cols = r.columns.map((c) => c.toLowerCase())
    const iId = cols.indexOf('id_carta')
    const iFrase = cols.indexOf('frase')
    if (iId < 0 || iFrase < 0) return {}
    const out: Record<string, string> = {}
    for (const v of r.values) {
      const frase = String(v[iFrase] ?? '').trim()
      if (v[iId] !== null && frase && !frase.includes('___')) out[String(v[iId])] = frase.slice(0, 80)
    }
    return out
  } catch {
    return {}
  }
}

// ─── Estado de cada una ─────────────────────────────────────────────────────

export interface EstadoMejoras {
  marcas: Marcas
  /** Ids de las cartas del mazo. */
  ids: string[]
  gritos: Record<string, string>
}

export function estadosMejoras({ marcas, ids, gritos }: EstadoMejoras): Record<MejoraId, EstadoMejora> {
  const radar = [marcas['mej-radar-grupo'], marcas['mej-radar-prom']].filter(Boolean).length
  const conGrito = ids.filter((id) => gritos[id]).length
  return {
    radar: radar === 2 ? 'hecho' : radar ? 'medio' : 'pendiente',
    gritos: ids.length && conGrito === ids.length ? 'hecho' : conGrito ? 'medio' : 'pendiente',
    ajuste: marcas['mej-ajuste'] ? 'hecho' : 'pendiente',
    presentador: marcas['mej-presentador'] ? 'hecho' : 'pendiente',
    informe: marcas['mej-informe'] ? 'hecho' : 'pendiente',
    lujo: marcas['mej-lujo'] ? 'hecho' : 'pendiente',
  }
}

/** Qué falta, en una línea (null si está hecha). */
export function faltaMejora(id: MejoraId, e: EstadoMejoras): string | null {
  const est = estadosMejoras(e)[id]
  if (est === 'hecho') return null
  if (id === 'radar') {
    if (e.marcas['mej-radar-grupo']) return 'Ya está el GROUP BY. Falta el AVG.'
    if (e.marcas['mej-radar-prom']) return 'Ya está el AVG. Falta el GROUP BY por color.'
  }
  if (id === 'gritos' && est === 'medio') {
    const faltan = e.ids.filter((x) => !e.gritos[x]).length
    return faltan === 1 ? "Falta el grito de 1 carta." : `Faltan los gritos de ${faltan} cartas.`
  }
  return null
}

// ─── Python: lo que prueba la plataforma (va dentro de SONDA_PROGRAMAR) ─────

export interface ResultadoMejoraPy {
  ok: boolean
  motivo?: 'falta' | 'no_str' | 'le_falta' | 'distinto' | 'igual_rareza' | 'igual_color' | 'sin_nombre' | 'sin_cartas' | 'tiempo' | 'error' | null
  detalle?: string
}

/** Lo que dice Rodolfo de cada mejora de Python. null si anda. */
export function explicarMejoraPy(id: 'presentador' | 'informe' | 'lujo', r: ResultadoMejoraPy | undefined): string | null {
  if (!r || r.ok) return null
  const fn = id === 'presentador' ? 'describir()' : id === 'informe' ? 'contar_colores()' : 'carta()'
  switch (r.motivo) {
    case 'falta': return `Todavía no hay una función ${fn.replace('()', '')}.`
    case 'no_str': return `${fn} tiene que devolver un texto con return.`
    case 'le_falta': return `A la frase de describir() le falta ${r.detalle ?? 'algo'}.`
    case 'distinto': return `contar_colores() da ${r.detalle ?? 'otra cosa'}, y el GROUP BY da otra cosa. Revisá el hueco.`
    case 'igual_rareza': return 'Tu carta de lujo se ve igual para una común que para una legendaria: el borde tiene que cambiar con la rareza.'
    case 'igual_color': return 'Tu carta de lujo se ve igual con cualquier color: falta el símbolo del color.'
    case 'sin_nombre': return 'carta(fila) tiene que mostrar el nombre de la carta.'
    case 'sin_cartas': return 'Para probarla hacen falta cartas en tu tabla.'
    case 'tiempo': return `${fn} tardó demasiado y la frenamos. ¿Hay un bucle que nunca termina?`
    default: {
      // Una columna que no existe: el hueco sin completar, o un nombre mal escrito.
      const col = /PYCRAFT_COL\|(.*?)\|(.*?)'?$/.exec(r.detalle ?? '')
      if (col?.[1] === '___') return `En ${fn} todavía hay un hueco ___ para completar.`
      if (col) return `En ${fn}, tu carta no tiene la columna '${col[1]}'. Tiene: ${col[2]}.`
      if (/NameError: name '___'/.test(r.detalle ?? '')) return `En ${fn} todavía hay un hueco ___ para completar.`
      return `${fn} dio un error: ${r.detalle ?? 'revisala'}.`
    }
  }
}

/** Código Python de las pruebas (lo usa SONDA_PROGRAMAR). */
export const PRUEBAS_MEJORAS_PY = `
def _como_fila(d):
    return sqlite3.Fila(d) if hasattr(sqlite3, 'Fila') else dict(d)

def _probar_describir():
    f = globals().get('describir')
    if not callable(f):
        return {'ok': False, 'motivo': 'falta'}
    fila = _fila_real()
    if fila is None:
        return {'ok': False, 'motivo': 'sin_cartas'}
    r = f(fila)
    if not isinstance(r, str):
        return {'ok': False, 'motivo': 'no_str'}
    t = r.lower()
    for nombre, valor in (('el nombre', fila['nombre']), ('la rareza', fila['rareza']), ('el color', fila['color']), ('el poder', fila['poder'])):
        if str(valor).lower() not in t:
            return {'ok': False, 'motivo': 'le_falta', 'detalle': nombre}
    return {'ok': True}

def _probar_contar():
    f = globals().get('contar_colores')
    if not callable(f):
        return {'ok': False, 'motivo': 'falta'}
    con = sqlite3.connect('reino.db')
    mazo = con.execute('SELECT * FROM cartas').fetchall()
    if not mazo:
        return {'ok': False, 'motivo': 'sin_cartas'}
    esperado = {}
    for fila in con.execute('SELECT color, COUNT(*) AS n FROM cartas GROUP BY color').fetchall():
        esperado[str(fila[0])] = int(fila[1])
    r = f(list(mazo))
    try:
        obtenido = {str(k): int(v) for k, v in dict(r).items()}
    except Exception:
        return {'ok': False, 'motivo': 'distinto', 'detalle': str(r)[:60]}
    if obtenido != esperado:
        return {'ok': False, 'motivo': 'distinto', 'detalle': str(r)[:60]}
    return {'ok': True}

def _probar_lujo():
    f = globals().get('carta')
    if not callable(f):
        return {'ok': False, 'motivo': 'falta'}
    base = {'id': 990, 'nombre': 'Prueba', 'tipo': 'prueba', 'poder': 3, 'rareza': 'comun', 'color': 'liso'}
    def texto(cambios):
        d = dict(base)
        d.update(cambios)
        del _salida[:]
        r = f(_como_fila(d))
        return r if isinstance(r, str) else '\\n'.join(_salida)
    t0 = texto({})
    if 'Prueba' not in t0:
        return {'ok': False, 'motivo': 'sin_nombre'}
    if texto({'rareza': 'legendaria'}) == t0:
        return {'ok': False, 'motivo': 'igual_rareza'}
    if texto({'color': 'ondas'}) == t0:
        return {'ok': False, 'motivo': 'igual_color'}
    return {'ok': True}
`
