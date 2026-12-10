import { beforeEach, describe, expect, it } from 'vitest'
import initSqlJs, { type Database } from 'sql.js'
import { emparejarCartas, leerTablaCartas } from '@/lib/game/cartas/mazo'

// La copia del mazo que lee Python: 'Común' llega como 'comun' (si no, un
// mazo que la plataforma da por válido rompía el paso 8 con un KeyError).

let db: Database
const filas = () => leerTablaCartas(db)!.filas

beforeEach(async () => {
  const SQL = await initSqlJs()
  db = new SQL.Database()
})

describe('emparejarCartas', () => {
  it('arregla tildes, mayúsculas y plurales', () => {
    db.run(`CREATE TABLE cartas (id INTEGER PRIMARY KEY, nombre TEXT, tipo TEXT, poder INTEGER, Rareza TEXT, color TEXT, grito TEXT);
INSERT INTO cartas (nombre, poder, Rareza, color, grito) VALUES ('Común', 7, 'Común', 'Raya', 'Épica'), ('B', 3, 'ÉPICA', 'liso', 'ja');`)
    emparejarCartas(db)
    expect(filas().map((f) => [f.Rareza, f.color])).toEqual([['comun', 'rayas'], ['epica', 'liso']])
    // Lo que inventó el alumno queda como lo escribió.
    expect(filas()[0].nombre).toBe('Común')
    expect(filas()[0].grito).toBe('Épica')
  })

  it('lo que no se entiende queda igual, y sin tabla no pasa nada', () => {
    expect(() => emparejarCartas(db)).not.toThrow()
    db.run("CREATE TABLE cartas (id INTEGER PRIMARY KEY, nombre TEXT, poder INTEGER, rareza TEXT); INSERT INTO cartas VALUES (1, 'A', 'dos', 'mítica');")
    emparejarCartas(db)
    expect(filas()[0]).toMatchObject({ poder: 'dos', rareza: 'mítica' })
  })
})
