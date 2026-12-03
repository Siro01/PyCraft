import { beforeAll, describe, expect, it } from 'vitest'
import initSqlJs, { type Database } from 'sql.js'
import {
  MEJORA, MEJORAS, esAjusteFino, estadosMejoras, explicarMejoraPy, faltaMejora, leerGritos, marcasMejoraSql,
} from '@/lib/game/cartas/mejoras'
import { SONDA_PROGRAMAR, SONDA_TEXTOS } from '@/lib/game/cartas/sondas'
import { sentencias } from '@/lib/game/cartas/mazo'
import type { TableDiff } from '@/lib/game/executor/sql-runner'

// Las mejoras se revisan sobre el mazo propio: con el mazo de ejemplo, la
// plantilla completada gana su marca y las trampas no.

let db: Database

beforeAll(async () => {
  const SQL = await initSqlJs()
  db = new SQL.Database()
  db.run(`CREATE TABLE cartas (id INTEGER PRIMARY KEY, nombre TEXT, tipo TEXT, poder INTEGER, rareza TEXT, color TEXT);
INSERT INTO cartas (nombre, tipo, poder, rareza, color) VALUES
  ('Tostadora', 'robot', 4, 'comun', 'liso'),
  ('Aspiradora', 'robot', 3, 'comun', 'rayas'),
  ('Licuadora', 'robot', 7, 'rara', 'damero'),
  ('Grúa', 'robot', 9, 'epica', 'ondas'),
  ('Lámpara', 'robot', 2, 'comun', 'liso'),
  ('Ventilador', 'robot', 5, 'comun', 'rayas');`)
})

const ids = ['1', '2', '3', '4', '5', '6']

describe('Mejoras', () => {
  it('son 6: 3 de SQL y 3 de Python, cada una con un hueco para completar', () => {
    expect(MEJORAS).toHaveLength(6)
    expect(MEJORAS.filter((m) => m.lang === 'sql')).toHaveLength(3)
    for (const m of MEJORAS) {
      expect(m.plantilla, m.id).toMatch(/___/)
      expect(m.plantilla.split('\n')[0], m.id).toMatch(/MEJORA · /)
    }
  })

  it('la solución del docente tiene una respuesta por hueco, y la del radar gana la marca', () => {
    for (const m of MEJORAS) expect(m.respuestas, m.id).toHaveLength(m.plantilla.split('___').length - 1)
    let i = 0
    const resuelto = MEJORA.radar.plantilla.replace(/___/g, () => MEJORA.radar.respuestas[i++])
    const marcas = Object.assign({}, ...sentencias(resuelto).map((s) => marcasMejoraSql(db, s)))
    expect(marcas).toEqual({ 'mej-radar-grupo': true, 'mej-radar-prom': true })
  })

  it('radar: la plantilla completada gana las dos mitades', () => {
    const lleno = MEJORA.radar.plantilla.replace('GROUP BY ___', 'GROUP BY color').replace('AVG(___)', 'AVG(poder)')
    const marcas = Object.assign({}, ...sentencias(lleno).map((s) => marcasMejoraSql(db, s)))
    expect(marcas).toEqual({ 'mej-radar-grupo': true, 'mej-radar-prom': true })
    expect(estadosMejoras({ marcas, ids, gritos: {} }).radar).toBe('hecho')
  })

  it('radar: agrupar por otra columna o promediar otra cosa no vale', () => {
    expect(marcasMejoraSql(db, 'SELECT rareza, COUNT(*) FROM cartas GROUP BY rareza')).toEqual({})
    expect(marcasMejoraSql(db, 'SELECT AVG(id) FROM cartas')).toEqual({})
    expect(marcasMejoraSql(db, "SELECT color, COUNT(*) FROM cartas WHERE color = 'liso' GROUP BY color")).toEqual({})
    // El orden de las filas no importa
    expect(marcasMejoraSql(db, 'SELECT color, COUNT(*) FROM cartas GROUP BY color ORDER BY COUNT(*) DESC')).toEqual({ 'mej-radar-grupo': true })
  })

  it('radar a medias: Rodolfo dice qué falta', () => {
    const e = { marcas: { 'mej-radar-grupo': true as const }, ids, gritos: {} }
    expect(estadosMejoras(e).radar).toBe('medio')
    expect(faltaMejora('radar', e)).toMatch(/AVG/)
  })

  it('gritos: hecha cuando todas las cartas tienen frase; a medias, cuenta las que faltan', () => {
    db.run(MEJORA.gritos.plantilla.replace("'___'", "'¡Tostada!'"))
    let g = leerGritos(db)
    expect(g).toEqual({ '1': '¡Tostada!' })
    expect(estadosMejoras({ marcas: {}, ids, gritos: g }).gritos).toBe('medio')
    expect(faltaMejora('gritos', { marcas: {}, ids, gritos: g })).toMatch(/gritos de 5 cartas/)
    // Re-ejecutar la plantilla no rompe (IF NOT EXISTS)
    db.run("CREATE TABLE IF NOT EXISTS gritos (id_carta INTEGER, frase TEXT); INSERT INTO gritos VALUES (2, '¡Fiu!'), (3, 'Brrr'), (4, '¡Arriba!'), (5, 'Click'), (6, '___');")
    g = leerGritos(db)
    expect(g['6']).toBeUndefined() // un hueco sin completar no cuenta
    db.run("UPDATE gritos SET frase = 'Fuuu' WHERE id_carta = 6")
    expect(estadosMejoras({ marcas: {}, ids, gritos: leerGritos(db) }).gritos).toBe('hecho')
  })

  it('ajuste fino: UPDATE con WHERE que cambia 2 o más cartas', () => {
    const cambios = (n: number): TableDiff[] => [{ name: 'cartas', columns: [], created: false, rows: Array.from({ length: n }, () => ({ cells: [], state: 'changed' as const })) }]
    const upd = "UPDATE cartas SET poder = poder + 1 WHERE color = 'rayas'"
    expect(esAjusteFino([upd], cambios(2))).toBe(true)
    expect(esAjusteFino([upd], cambios(1))).toBe(false)
    expect(esAjusteFino(['UPDATE cartas SET poder = 3'], cambios(6))).toBe(false)
    expect(esAjusteFino(["UPDATE gritos SET frase = 'x' WHERE id_carta > 0"], cambios(2))).toBe(false)
  })

  it('las pruebas de Python van dentro de la sonda, y al publicar salen textos y frases', () => {
    for (const fn of ['_probar_describir', '_probar_contar', '_probar_lujo']) expect(SONDA_PROGRAMAR).toContain(fn)
    expect(SONDA_TEXTOS).toContain("'frases': _frases")
  })

  it('Rodolfo explica cada falla de Python', () => {
    expect(explicarMejoraPy('presentador', { ok: true })).toBeNull()
    expect(explicarMejoraPy('presentador', { ok: false, motivo: 'le_falta', detalle: 'el color' })).toMatch(/el color/)
    expect(explicarMejoraPy('informe', { ok: false, motivo: 'distinto', detalle: "{'liso': 2}" })).toMatch(/GROUP BY/)
    expect(explicarMejoraPy('lujo', { ok: false, motivo: 'igual_rareza' })).toMatch(/rareza/)
    // El hueco sin completar se dice en palabras, no con el error de Python
    expect(explicarMejoraPy('presentador', { ok: false, motivo: 'error', detalle: "KeyError: 'PYCRAFT_COL|___|id, nombre, color'" })).toMatch(/hueco ___/)
    expect(explicarMejoraPy('presentador', { ok: false, motivo: 'error', detalle: "KeyError: 'PYCRAFT_COL|colour|id, nombre, color'" })).toMatch(/no tiene la columna 'colour'. Tiene: id, nombre, color\./)
    expect(explicarMejoraPy('informe', { ok: false, motivo: 'error', detalle: "NameError: name '___' is not defined" })).toMatch(/hueco ___/)
  })
})
