import { beforeAll, describe, expect, it } from 'vitest'
import initSqlJs, { type Database } from 'sql.js'
import {
  PRACTICA, PRACTICA_IDS, contextoDe, marcaMonigote, monigotePorId, revisarAntesPython, revisarAtaque, revisarSalidaPython,
  type AtaquePython, type AtaqueSql,
} from '@/lib/game/cartas/monigotes'
import { sqlTablasReglas } from '@/lib/game/cartas/reglas'

// Los monigotes de práctica (Contador, Detective, Mago) sobre el mazo de
// ejemplo "Robots de Chatarra": lo bueno pega, las trampas no.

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

const [porColor, promedio, porRareza] = PRACTICA.contador.ataques as AtaqueSql[]
const [entre, letra, debiles] = PRACTICA.detective.ataques as AtaqueSql[]
const [suma, fuertes, debil] = PRACTICA.mago.ataques as AtaquePython[]

describe('monigotes de práctica', () => {
  it('son tres, con 3 ataques cada uno y su propia marca', () => {
    expect(PRACTICA_IDS).toEqual(['contador', 'detective', 'mago'])
    for (const id of PRACTICA_IDS) {
      expect(monigotePorId(id).ataques).toHaveLength(3)
      expect(marcaMonigote(id)).toBe(`mono-${id}`)
    }
    expect(monigotePorId('crear').nombre).toBe('Monigote de Paja')
  })

  it('las plantillas traen un hueco y no pegan sin completar', () => {
    const c = contextoDe(db)!
    for (const id of PRACTICA_IDS) {
      for (const a of PRACTICA[id].ataques) {
        expect(a.plantilla(c)).toContain('___')
        if (a.lang === 'sql') expect(revisarAtaque(a, db, a.plantilla(c)).ok).toBe(false)
        else expect(revisarAntesPython(a, a.plantilla(c))).not.toBeNull()
      }
    }
  })
})

describe('Monigote Contador', () => {
  it('cuenta por color con GROUP BY, en cualquier orden', () => {
    expect(revisarAtaque(porColor, db, 'SELECT color, COUNT(*) FROM cartas GROUP BY color;').ok).toBe(true)
    expect(revisarAtaque(porColor, db, 'SELECT color, COUNT(*) FROM cartas GROUP BY color ORDER BY COUNT(*) DESC;').ok).toBe(true)
    expect(revisarAtaque(porColor, db, 'SELECT rareza, COUNT(*) FROM cartas GROUP BY rareza;').ok).toBe(false)
    expect(revisarAtaque(porColor, db, "SELECT color, COUNT(*) FROM cartas WHERE poder > 3 GROUP BY color;").ok).toBe(false)
  })

  it('el promedio sale con AVG y no con un número a mano', () => {
    expect(revisarAtaque(promedio, db, 'SELECT AVG(poder) FROM cartas;').ok).toBe(true)
    expect(revisarAtaque(promedio, db, 'SELECT 5;').ok).toBe(false)
    expect(revisarAtaque(promedio, db, 'SELECT AVG(poder) FROM cartas WHERE rareza = \'comun\';').ok).toBe(false)
  })

  it('suma por rareza', () => {
    expect(revisarAtaque(porRareza, db, 'SELECT rareza, SUM(poder) FROM cartas GROUP BY rareza;').ok).toBe(true)
    expect(revisarAtaque(porRareza, db, 'SELECT rareza, SUM(poder) FROM cartas GROUP BY color;').ok).toBe(false)
  })
})

describe('Monigote Detective', () => {
  it('BETWEEN 3 AND 6 y pega una carta de la respuesta', () => {
    const r = revisarAtaque(entre, db, 'SELECT nombre, poder FROM cartas WHERE poder BETWEEN 3 AND 6;')
    expect(r.ok).toBe(true)
    expect([3, 4, 5]).toContain(r.carta?.poder)
    expect(revisarAtaque(entre, db, 'SELECT nombre, poder FROM cartas WHERE poder BETWEEN 2 AND 6;').ok).toBe(false)
    expect(revisarAtaque(entre, db, 'SELECT nombre, poder FROM cartas WHERE poder >= 3 AND poder <= 6;').ok).toBe(false)
  })

  it('LIKE con una letra que tenga, completa', () => {
    expect(revisarAtaque(letra, db, "SELECT nombre FROM cartas WHERE nombre LIKE 'L%';").ok).toBe(true)
    expect(revisarAtaque(letra, db, "SELECT nombre FROM cartas WHERE nombre LIKE 't%';").ok).toBe(true)
    expect(revisarAtaque(letra, db, "SELECT nombre FROM cartas WHERE nombre LIKE 'Z%';").ok).toBe(false)
    expect(revisarAtaque(letra, db, "SELECT nombre FROM cartas WHERE nombre LIKE 'Li%';").ok).toBe(false)
    expect(revisarAtaque(letra, db, "SELECT nombre FROM cartas WHERE nombre LIKE 'L%' AND poder > 5;").ok).toBe(false)
  })

  it('las 2 más débiles con ORDER BY y LIMIT', () => {
    const r = revisarAtaque(debiles, db, 'SELECT nombre, poder FROM cartas ORDER BY poder LIMIT 2;')
    expect(r.ok).toBe(true)
    expect(r.carta?.nombre).toBe('Lámpara Espía')
    expect(revisarAtaque(debiles, db, 'SELECT nombre, poder FROM cartas ORDER BY poder DESC LIMIT 2;').ok).toBe(false)
    expect(revisarAtaque(debiles, db, 'SELECT nombre, poder FROM cartas ORDER BY poder LIMIT 3;').ok).toBe(false)
  })

  it('nunca cambia el mazo', () => {
    expect(revisarAtaque(entre, db, 'DELETE FROM cartas; SELECT nombre, poder FROM cartas WHERE poder BETWEEN 3 AND 6;').ok).toBe(false)
    expect(contextoDe(db)!.cartas).toHaveLength(6)
  })
})

describe('Monigote Mago', () => {
  const ctx = () => contextoDe(db)!

  it('suma con for (30) y no acepta SUM', () => {
    const codigo = suma.plantilla(ctx()).replace('___', 'poder')
    expect(revisarAntesPython(suma, codigo)).toBeNull()
    expect(revisarSalidaPython(suma, ctx(), '30\n', null).ok).toBe(true)
    expect(revisarSalidaPython(suma, ctx(), '29\n', null).ok).toBe(false)
    expect(revisarAntesPython(suma, 'print(mi_reino("SELECT SUM(poder) FROM cartas"))')).not.toBeNull()
  })

  it('es_fuerte cuenta 3 cartas de 5 o más', () => {
    const codigo = fuertes.plantilla(ctx()).replace('___', '5')
    expect(revisarAntesPython(fuertes, codigo)).toBeNull()
    expect(revisarSalidaPython(fuertes, ctx(), '3', null).ok).toBe(true)
    expect(revisarSalidaPython(fuertes, ctx(), '2', null).ok).toBe(false)
    expect(revisarAntesPython(fuertes, 'print(3)')).not.toBeNull()
  })

  it('la más débil con for e if, sin ORDER BY', () => {
    const codigo = debil.plantilla(ctx()).replace('___', '<')
    expect(revisarAntesPython(debil, codigo)).toBeNull()
    const r = revisarSalidaPython(debil, ctx(), 'Lámpara Espía', null)
    expect(r.ok).toBe(true)
    expect(r.carta?.poder).toBe(2)
    expect(revisarSalidaPython(debil, ctx(), 'Mega Grúa', null).ok).toBe(false)
    expect(revisarAntesPython(debil, codigo.replace('SELECT * FROM cartas', 'SELECT * FROM cartas ORDER BY poder'))).not.toBeNull()
  })
})
