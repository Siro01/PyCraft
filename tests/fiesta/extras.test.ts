import { beforeAll, describe, expect, it } from 'vitest'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { BASE_CIRCO, JEFES_EXTRA, comparar, golpeExtra, type ResultadoSql } from '@/lib/game/extras/jefes'

// Los jefes extra del Acto III: cada solución corre sobre la base del circo y
// trae filas; la corrección acepta lo equivalente y rechaza lo que no es.

let SQL: SqlJsStatic
beforeAll(async () => { SQL = await initSqlJs() })

function correr(consulta: string): ResultadoSql {
  const db = new SQL.Database()
  db.run(BASE_CIRCO)
  const res = db.exec(consulta)
  db.close()
  if (!res.length) return { columns: [], rows: [] }
  return { columns: res[0].columns, rows: res[0].values.map((r) => r.map((v) => String(v))) }
}

describe('jefes extra', () => {
  for (const j of JEFES_EXTRA) {
    it(`${j.nombre}: las soluciones y los ejemplos corren y traen filas`, () => {
      for (const e of [...j.practica, ...j.pelea]) {
        const r = correr(e.solucion)
        expect(r.rows.length, e.id).toBeGreaterThan(0)
        expect(comparar(r, r, e.orden).ok).toBe(true)
      }
      for (const ej of j.explicacion) expect(correr(ej.codigo).rows.length, ej.titulo).toBeGreaterThan(0)
    })

    it(`${j.nombre}: 5 ataques le sacan toda la vida`, () => {
      expect(golpeExtra(j) * j.pelea.length).toBeGreaterThanOrEqual(j.hpMax)
    })

    it(`${j.nombre}: los ids no se repiten`, () => {
      const ids = [...j.practica, ...j.pelea].map((e) => e.id)
      expect(new Set(ids).size).toBe(ids.length)
    })
  }

  it('acepta otro orden de columnas iguales, mayúsculas y alias, y AVG con o sin decimales', () => {
    const esperado = correr("SELECT nombre FROM artistas WHERE aplausos > 100;")
    expect(comparar(correr("select NOMBRE as n from artistas where aplausos>100"), esperado, false).ok).toBe(true)
    expect(comparar({ columns: ['x'], rows: [['95.0']] }, { columns: ['y'], rows: [['95']] }, false).ok).toBe(true)
  })

  it('sin ORDER BY no importa el orden; con ORDER BY sí', () => {
    const asc = correr('SELECT nombre, aplausos FROM artistas ORDER BY aplausos;')
    const desc = correr('SELECT nombre, aplausos FROM artistas ORDER BY aplausos DESC;')
    expect(comparar(desc, asc, false).ok).toBe(true)
    expect(comparar(desc, asc, true)).toEqual({ ok: false, motivo: 'orden' })
  })

  it('rechaza lo que no es: otras columnas, otras filas, nada', () => {
    const esperado = correr("SELECT nombre FROM artistas WHERE numero = 'malabares';")
    expect(comparar(correr('SELECT nombre, edad FROM artistas;'), esperado, false)).toEqual({ ok: false, motivo: 'columnas' })
    expect(comparar(correr('SELECT nombre FROM artistas;'), esperado, false)).toEqual({ ok: false, motivo: 'filas' })
    expect(comparar(correr("SELECT nombre FROM artistas WHERE numero = 'magia';"), esperado, false)).toEqual({ ok: false, motivo: 'valores' })
    expect(comparar(correr("SELECT nombre FROM artistas WHERE numero = 'leones';"), esperado, false)).toEqual({ ok: false, motivo: 'vacio' })
  })
})
