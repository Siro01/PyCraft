import { beforeAll, describe, expect, it } from 'vitest'
import initSqlJs, { type Database } from 'sql.js'
import { MONIGOTES, contextoDe, revisarAntesPython, revisarAtaque, revisarSalidaPython, type AtaquePython, type AtaqueSql } from '@/lib/game/cartas/monigotes'
import { sqlTablasReglas } from '@/lib/game/cartas/reglas'

// El Monigote de Paja se pelea sobre el mazo propio: con el mazo de ejemplo
// ("Robots de Chatarra") las respuestas buenas pegan y las trampas no.

let db: Database

beforeAll(async () => {
  const SQL = await initSqlJs()
  db = new SQL.Database()
  db.run(sqlTablasReglas())
  db.run(`CREATE TABLE cartas (id INTEGER PRIMARY KEY, nombre TEXT, tipo TEXT, poder INTEGER, rareza TEXT, color TEXT, bateria INTEGER);
INSERT INTO cartas (nombre, tipo, poder, rareza, color, bateria) VALUES
  ('Tostadora Furiosa', 'robot', 4, 'comun', 'liso', 80),
  ('Robot Aspiradora', 'robot', 3, 'comun', 'rayas', 100),
  ('Licuadora Gigante', 'robot', 7, 'rara', 'damero', 45),
  ('Mega Grúa', 'robot', 9, 'epica', 'ondas', 20),
  ('Lámpara Espía', 'robot', 2, 'comun', 'liso', 60),
  ('Ventilador Turbo', 'robot', 5, 'comun', 'rayas', 75);`)
})

const [contar, color, inventada] = MONIGOTES.crear.ataques as AtaqueSql[]
const [suma, rotas, orden] = MONIGOTES.balancear.ataques as AtaqueSql[]
const [mejor, comunes, barra] = MONIGOTES.programar.ataques as AtaquePython[]

describe('Monigote de Paja', () => {
  it('lee el contexto del mazo con la columna inventada', () => {
    const c = contextoDe(db)!
    expect(c.cartas).toHaveLength(6)
    expect(c.inventadas).toEqual(['bateria'])
  })

  it('ataque 1: COUNT(*) pega, un número escrito a mano no', () => {
    expect(revisarAtaque(contar, db, 'SELECT COUNT(*) FROM cartas;').ok).toBe(true)
    expect(revisarAtaque(contar, db, 'SELECT 6;').ok).toBe(false)
    expect(revisarAtaque(contar, db, "SELECT COUNT(*) FROM cartas WHERE color = 'liso';").ok).toBe(false)
  })

  it('ataque 2: un color completo pega con la carta de la respuesta', () => {
    const r = revisarAtaque(color, db, "SELECT nombre, color FROM cartas WHERE color = 'liso';")
    expect(r.ok).toBe(true)
    expect(r.carta?.nombre).toBe('Tostadora Furiosa')
    expect(revisarAtaque(color, db, "SELECT nombre FROM cartas WHERE color = 'violeta';").ok).toBe(false)
    expect(revisarAtaque(color, db, "SELECT nombre FROM cartas WHERE color = 'liso' OR color = 'rayas';").ok).toBe(false)
    expect(revisarAtaque(color, db, "SELECT nombre FROM cartas WHERE color = 'liso' AND poder > 3;").ok).toBe(false)
    expect(revisarAtaque(color, db, "SELECT COUNT(*) FROM cartas WHERE color = 'liso';").ok).toBe(false)
  })

  it('ataque 3: nombre y columna inventada de todas las cartas', () => {
    expect(revisarAtaque(inventada, db, 'SELECT nombre, bateria FROM cartas;').ok).toBe(true)
    expect(revisarAtaque(inventada, db, 'SELECT nombre, poder FROM cartas;').ok).toBe(false)
    expect(revisarAtaque(inventada, db, 'SELECT nombre, bateria FROM cartas WHERE poder > 3;').ok).toBe(false)
  })

  it('nunca cambia el mazo: solo acepta SELECT', () => {
    const r = revisarAtaque(contar, db, "DELETE FROM cartas WHERE id = 1; SELECT COUNT(*) FROM cartas;")
    expect(r.ok).toBe(false)
    expect(contextoDe(db)!.cartas).toHaveLength(6)
  })

  it('con huecos o vacío no pega y explica por qué', () => {
    expect(revisarAtaque(contar, db, contar.plantilla(contextoDe(db)!)).motivo).toMatch(/hueco/)
    expect(revisarAtaque(contar, db, '   ').motivo).toBeTruthy()
  })
})

describe('Monigote Balanza', () => {
  it('ataque 1: SUM(poder) da lo que suma su mazo', () => {
    expect(revisarAtaque(suma, db, 'SELECT SUM(poder) FROM cartas;').ok).toBe(true)
    expect(revisarAtaque(suma, db, 'SELECT 30;').ok).toBe(false)
    expect(revisarAtaque(suma, db, 'SELECT SUM(poder) FROM cartas WHERE poder > 3;').ok).toBe(false)
  })

  it('ataque 2: la búsqueda de comunes rotas, con las condiciones justas', () => {
    expect(revisarAtaque(rotas, db, "SELECT nombre, poder FROM cartas WHERE rareza = 'comun' AND poder > 5;").ok).toBe(true)
    expect(revisarAtaque(rotas, db, "SELECT nombre FROM cartas WHERE rareza = 'xyz';").ok).toBe(false)
  })

  it('ataque 3: ORDER BY poder DESC y pega la más fuerte', () => {
    const r = revisarAtaque(orden, db, 'SELECT nombre, poder FROM cartas ORDER BY poder DESC;')
    expect(r.ok).toBe(true)
    expect(r.carta?.nombre).toBe('Mega Grúa')
    expect(revisarAtaque(orden, db, 'SELECT nombre, poder FROM cartas ORDER BY poder;').ok).toBe(false)
  })
})

describe('Monigote Robot (lo que imprime, sin correr Python)', () => {
  const ctx = () => contextoDe(db)!

  it('antes de correr: huecos y palabras que faltan', () => {
    expect(revisarAntesPython(mejor, mejor.plantilla(ctx()))).toMatch(/hueco/)
    expect(revisarAntesPython(comunes, 'print(4)')).toMatch(/for/)
    expect(revisarAntesPython(barra, 'print("#########")')).toMatch(/"#"/)
  })

  it('compara la última línea con lo que da su mazo', () => {
    expect(revisarSalidaPython(mejor, ctx(), 'Mega Grúa\n', null).ok).toBe(true)
    expect(revisarSalidaPython(mejor, ctx(), 'Mega Grúa', null).carta?.nombre).toBe('Mega Grúa')
    expect(revisarSalidaPython(mejor, ctx(), 'Tostadora Furiosa', null).ok).toBe(false)
    expect(revisarSalidaPython(comunes, ctx(), '4', null).ok).toBe(true)
    expect(revisarSalidaPython(barra, ctx(), '#########', null).ok).toBe(true)
    expect(revisarSalidaPython(barra, ctx(), '', null).motivo).toMatch(/print/)
    expect(revisarSalidaPython(barra, ctx(), '', 'NameError').ok).toBe(false)
  })
})
