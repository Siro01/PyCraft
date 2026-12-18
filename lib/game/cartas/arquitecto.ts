// ─── El Arquitecto con cartas (jefe final, Junior) ──────────────────────────
// La pelea tiene dos golpes:
//   1. Invocar el mazo con código: un for sobre mi_reino() que imprime cada
//      carta con la carta() que el alumno programó en AreaTrabajo. Saca 35 %.
//   2. El duelo: su mazo publicado contra MAZO_ARQUITECTO. Si gana, el jefe cae.
// Acá vive todo lo que no es pantalla: la plantilla, el preludio de Python que
// carga la carta() guardada (o una de repuesto), la revisión del golpe 1 y
// cómo se arma reino.db desde la foto publicada. Tests: tests/cartas/arquitecto.test.ts.

import { MAQUINA_SQL } from '@/lib/game/executor/pyodide-runner'
import { validarMazo, type Carta } from './reglas'
import type { FotoPublicada } from './area-store'

export const ARQUITECTO_ID = 'el-arquitecto'

export const ARQ = {
  /** Parte de la vida que saca el golpe 1. */
  golpe1: 0.35,
  /** Derrotas en el duelo antes de que el Arquitecto muestre su intención. */
  derrotasParaIntencion: 2,
  /** Freno para correr la carta() guardada en AreaTrabajo. */
  limiteGuardadoSeg: 2,
  /** challenge_id con el que el golpe 1 queda en attack_records. */
  idGolpe1: 'arq-invocar',
  /** challenge_id con el que el duelo ganado queda en attack_records. */
  idDuelo: 'arq-duelo',
} as const

export const PLANTILLA_INVOCAR = `for c in mi_reino("SELECT * FROM ___ ORDER BY ___ DESC"):
    print(___(c))
`

/** Lo que se lee en gris en cada hueco: qué va ahí, sin decir la respuesta. */
export const GUIAS_INVOCAR = ['tabla', 'columna', 'función'] as const

export const SOLUCION_INVOCAR = `for c in mi_reino("SELECT * FROM cartas ORDER BY poder DESC"):
    print(carta(c))
`

/** Vida que le queda al jefe después del golpe 1. */
export function vidaTrasGolpe1(hpMax: number, hpActual: number): number {
  return Math.max(1, Math.min(hpActual, hpMax) - Math.round(hpMax * ARQ.golpe1))
}

// ─── Puerta: ¿tiene un mazo publicado que sirva? ────────────────────────────

/** El mazo de la foto publicada, o null si no hay foto o rompe las reglas. */
export function mazoPublicado(foto: FotoPublicada | null | undefined): Carta[] | null {
  if (!foto || !Array.isArray(foto.filas)) return null
  const v = validarMazo(foto.filas)
  return v.ok ? v.cartas : null
}

// ─── reino.db desde la foto publicada ────────────────────────────────────────
// Se invoca el mazo publicado (el mismo que después pelea), no el reino de hoy:
// así el golpe 1 y el duelo usan las mismas cartas, y la página de prueba del
// docente puede armarlo para cualquier alumno sin leer su registro.

const ident = (c: string) => `"${String(c).replace(/"/g, '""')}"`
function valorSql(v: unknown): string {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  if (typeof v === 'boolean') return v ? '1' : '0'
  return `'${String(v).replace(/'/g, "''")}'`
}

/** CREATE TABLE cartas + INSERT de cada fila de la foto. */
export function sqlCartasDesdeFoto(foto: Pick<FotoPublicada, 'columnas' | 'filas'>): string[] {
  const cols = foto.columnas?.length ? foto.columnas : Object.keys(foto.filas[0] ?? { id: 0 })
  const out = [`CREATE TABLE cartas (${cols.map(ident).join(', ')});`]
  for (const f of foto.filas) {
    out.push(`INSERT INTO cartas (${cols.map(ident).join(', ')}) VALUES (${cols.map((c) => valorSql(f[c])).join(', ')});`)
  }
  return out
}

// ─── Python: el preludio del golpe 1 ─────────────────────────────────────────
// Corre antes del código del alumno, en su mismo espacio de nombres (como la
// máquina del Nexo). Hace tres cosas:
//   · envuelve mi_reino() para anotar qué cartas devolvió (para revisar);
//   · corre en silencio el python_code guardado en AreaTrabajo, con freno de
//     2 s, para que carta() exista;
//   · si eso falla, no define carta(), carta() rompe con alguna carta o no
//     muestra el nombre, deja una carta() de repuesto. Nunca frena al jefe.

export type EstadoCarta = 'propia' | 'error' | 'sin_carta' | 'sin_nombre' | 'vacio'

export const MENSAJE_REPUESTO: Record<Exclude<EstadoCarta, 'propia'>, string> = {
  error: 'Usé una carta de repuesto: tu función tenía un error. Igual podés invocar tu mazo.',
  sin_carta: 'Usé una carta de repuesto: en tu código de AreaTrabajo no encontré la función carta().',
  sin_nombre: 'Usé una carta de repuesto: tu carta() no muestra el nombre de la carta.',
  vacio: 'Usé una carta de repuesto: todavía no guardaste código en AreaTrabajo.',
}

/** Texto como literal de Python (JSON es un literal de string válido en Python). */
const literalPy = (s: string) => JSON.stringify(s)

export function preludioInvocar(codigoGuardado: string): string {
  return `${MAQUINA_SQL}
_arq_vistos = []
_arq_mi_reino_base = mi_reino

def _arq_mi_reino(orden):
    filas = _arq_mi_reino_base(orden)
    for _f in filas:
        try:
            _arq_vistos.append(str(_f["nombre"]))
        except Exception:
            pass
    return filas

def _arq_carta_repuesto(fila):
    return f"| {fila['nombre']} · poder {fila['poder']} · {fila['color']} |"

_arq_codigo = ${literalPy(codigoGuardado)}
_arq_estado = "vacio"
if _arq_codigo.strip():
    _arq_print, _arq_input = print, input
    print = lambda *a, **k: None
    input = lambda *a, **k: ""
    try:
        _pycraft_reloj(${ARQ.limiteGuardadoSeg})
        exec(compile(_arq_codigo, "<alumno>", "exec"), globals())
        if not callable(globals().get("carta")):
            _arq_estado = "sin_carta"
        else:
            _arq_estado = "propia"
            for _f in _arq_mi_reino_base("SELECT * FROM cartas"):
                if str(_f["nombre"]) not in str(carta(_f)):
                    _arq_estado = "sin_nombre"
    except BaseException:
        _arq_estado = "error"
    finally:
        print, input = _arq_print, _arq_input
        _pycraft_reloj()
if _arq_estado != "propia":
    carta = _arq_carta_repuesto
mi_reino = _arq_mi_reino
`
}

export const SONDA_INVOCAR = `
import json
_pycraft_result = json.dumps({"vistos": _arq_vistos, "estado": _arq_estado})
`

export interface SondaInvocar { vistos: string[]; estado: EstadoCarta }

export function leerSondaInvocar(v: unknown): SondaInvocar | null {
  if (!v || typeof v !== 'object') return null
  const o = v as { vistos?: unknown; estado?: unknown }
  if (!Array.isArray(o.vistos) || typeof o.estado !== 'string') return null
  return { vistos: o.vistos.map(String), estado: o.estado as EstadoCarta }
}

// ─── Revisión del golpe 1 ────────────────────────────────────────────────────

/** Saca comentarios (# …) que no estén dentro de un texto, para revisar el código. */
function sinComentarios(code: string): string {
  return code.split('\n').map((l) => {
    let comilla: string | null = null
    for (let i = 0; i < l.length; i++) {
      const ch = l[i]
      if (comilla) { if (ch === comilla && l[i - 1] !== '\\') comilla = null }
      else if (ch === '"' || ch === "'") comilla = ch
      else if (ch === '#') return l.slice(0, i)
    }
    return l
  }).join('\n')
}

export type RevisionInvocar =
  | { ok: true }
  | { ok: false; motivo: string }

/** ¿El golpe 1 pega? El código usa mi_reino( y carta(, la consulta devolvió
 *  cartas y la salida muestra el nombre de todas las que devolvió. */
export function revisarInvocar(code: string, output: string, sonda: SondaInvocar | null): RevisionInvocar {
  const limpio = sinComentarios(code)
  if (!/\bmi_reino\s*\(/.test(limpio)) return { ok: false, motivo: 'Para invocar tu mazo hay que pedírselo a tu reino: usá mi_reino("…").' }
  if (!/\bcarta\s*\(/.test(limpio)) return { ok: false, motivo: 'Cada carta se muestra con tu función: print(carta(c)).' }
  if (!sonda || sonda.vistos.length === 0) return { ok: false, motivo: 'Tu consulta no trajo ninguna carta. ¿La tabla se llama cartas?' }
  const faltan = sonda.vistos.filter((n) => !output.includes(n))
  if (faltan.length > 0) {
    return { ok: false, motivo: `Faltan cartas en la salida: ${faltan.slice(0, 3).join(', ')}${faltan.length > 3 ? '…' : ''}. ¿Imprimiste cada una con print(carta(c))?` }
  }
  return { ok: true }
}

// ─── Guardado en este navegador (wifi inestable) ─────────────────────────────
// El golpe 1 y la victoria se anotan primero acá y después en la cuenta. Si la
// red se cae, la victoria queda pendiente y se sube sola al volver (también
// desde cualquier otra página: CloudSyncBoot).

export const claveGolpe1 = (battleId: string) => `pysql:arq:golpe1:${battleId}`
export const claveDerrotas = (battleId: string) => `pysql:arq:derrotas:${battleId}`
export const CLAVE_VICTORIA_PENDIENTE = 'pysql:arq:victoria-pendiente'

export interface VictoriaPendiente {
  battleId: string
  userId: string
  attacksCount: number
  at: string
}
