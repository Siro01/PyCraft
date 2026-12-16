import { describe, expect, it } from 'vitest'
import { armarEscenas, calcularPresentacion, letrasGrandes, temasDePasada, fechaEnCubos, grillaPara, letrasEnGrilla, tablaPsql, COFRES_SECRETOS, PRIMER_JEFE, TEMAS } from '@/lib/game/presentacion'

const alumnos = [
  { id: 'a', turno: 'mañana' }, { id: 'b', turno: 'mañana' }, { id: 'c', turno: 'tarde' },
]
const victorias = [
  { user_id: 'a', boss_id: PRIMER_JEFE, completed_at: '2026-08-20T14:00:00Z' },
  { user_id: 'b', boss_id: PRIMER_JEFE, completed_at: '2026-08-19T13:00:00Z' },
  { user_id: 'b', boss_id: 'guardian-puerta', completed_at: '2026-08-26T13:00:00Z' },
  { user_id: 'c', boss_id: PRIMER_JEFE, completed_at: '2026-08-21T18:00:00Z' },
  { user_id: 'x', boss_id: PRIMER_JEFE, completed_at: '2026-08-01T10:00:00Z' }, // TEST: no cuenta
]

describe('presentación', () => {
  it('las habilidades blandas van justo antes de la despedida', () => {
    const e = armarEscenas(null)
    const i = e.findIndex((x) => x.tipo === 'blandas')
    expect(i).toBe(e.length - 2)
    expect(e[i].tipo === 'blandas' && e[i].habilidades).toContain('Tolerancia a la frustración')
  })

  it('cuenta jefes distintos y victorias por turno, y la primera victoria', () => {
    const d = calcularPresentacion(alumnos, victorias, [])
    expect(d.alumnos).toBe(3)
    expect(d.inicio).toBe('2026-08-19')
    expect(d.turnos).toEqual([
      { turno: 'mañana', alumnos: 2, jefes: 2, victorias: 3 },
      { turno: 'tarde', alumnos: 1, jefes: 1, victorias: 1 },
    ])
  })

  it('suma solo los cofres secretos, una vez por alumno, y tolera datos raros', () => {
    const [s1, s2] = COFRES_SECRETOS
    const d = calcularPresentacion(alumnos, [], [
      { user_id: 'a', shop: [{ id: s1 }, { id: s1 }, { id: s2 }, { id: 'sticker-comun' }] },
      { user_id: 'c', shop: [{ id: s1 }] },
      { user_id: 'b', shop: null },
      { user_id: 'x', shop: [{ id: s1 }] },
    ])
    expect(d.cofresSecretos).toBe(3)
    expect(d.cofres?.find((c) => c.id === s1)?.abiertos).toBe(2)
    expect(d.cofres?.find((c) => c.id === s2)?.abiertos).toBe(1)
  })

  it('cuenta a cuántos alumnos vencieron a cada jefe secreto', () => {
    const d = calcularPresentacion(alumnos, [], [
      { user_id: 'a', shop: [{ id: 'secret:win:secreto-errante' }, { id: 'secret:loss:secreto-vigia' }] },
      { user_id: 'b', shop: [{ id: 'secret:win:secreto-errante' }] },
      { user_id: 'x', shop: [{ id: 'secret:win:secreto-vigia' }] },
    ])
    expect(d.jefesSecretos?.find((j) => j.id === 'secreto-errante')?.vencidos).toBe(2)
    expect(d.jefesSecretos?.find((j) => j.id === 'secreto-vigia')?.vencidos).toBe(0)
  })

  it('con una foto vieja (sin detalle) los cofres y los jefes quedan sin número', () => {
    const viejo = { generado: '', inicio: null, alumnos: 1, turnos: [], cofresSecretos: 32 }
    const esc = armarEscenas(viejo)
    const cofres = esc.find((e) => e.tipo === 'mapa')
    const secretos = esc.find((e) => e.tipo === 'secretos')
    expect(cofres?.tipo === 'mapa' && cofres.total).toBe(32)
    expect(cofres?.tipo === 'mapa' && cofres.cofres.map((c) => c.abiertos)).toEqual([null, null, null, null])
    expect(secretos?.tipo === 'secretos' && secretos.jefes.every((j) => j.vencidos === null)).toBe(true)
  })

  it('sin datos, la presentación igual tiene título, aprendizajes y la descarga', () => {
    const tipos = armarEscenas(null).map((e) => (e.tipo === 'texto' ? e.arriba : e.tipo))
    expect(tipos).toEqual(['titulo', 'aprendieron', 'blandas', 'despedida'])
  })

  it('cada pasada del cilindro frena en 3 temas distintos, y dos pasadas seguidas los muestran todos', () => {
    const a = temasDePasada(0).map((t) => t.nombre)
    const b = temasDePasada(1).map((t) => t.nombre)
    expect(new Set(a).size).toBe(3)
    expect(new Set([...a, ...b]).size).toBe(TEMAS.length)
  })

  it('una letra por cubo: la fecha en 3 renglones y todo centrado en la grilla', () => {
    const fecha = fechaEnCubos('2026-09-03')
    expect(fecha).toEqual(['3 DE', 'SEPTIEMBRE', '2026'])
    const pregunta = ['¿CUÁNDO', 'EMPEZÓ', 'TODO?']
    const { cols, filas } = grillaPara(pregunta, fecha)
    expect([cols, filas]).toEqual([12, 5])
    const g = letrasEnGrilla(fecha, cols, filas)
    expect(g[0].every((c) => c === '')).toBe(true) // borde de cubos vacíos
    expect(g[2].join('')).toBe('SEPTIEMBRE')
    expect(g[2].indexOf('S')).toBe(1)
    expect(letrasEnGrilla(pregunta, cols, filas)[1].join('')).toBe('¿CUÁNDO')
  })

  it('la tabla sale como la imprime psql', () => {
    expect(tablaPsql(['dato', 'valor'], [['programadores', 7], ['jefes vencidos', 13]])).toEqual([
      '      dato      | valor',
      '----------------+-------',
      ' programadores  |     7',
      ' jefes vencidos |    13',
      '(2 filas)',
    ])
  })

  it('cada turno con alumnos es una escena de terminal con sus datos', () => {
    const d = calcularPresentacion(alumnos, victorias, [])
    const turnos = armarEscenas(d).filter((e) => e.tipo === 'turno')
    expect(turnos.map((e) => e.tipo === 'turno' && e.turno)).toEqual(['mañana', 'tarde'])
    expect(turnos[0].tipo === 'turno' && turnos[0].filas).toEqual([['programadores', 2], ['jefes vencidos', 2], ['batallas ganadas', 3]])
  })

  it('las cartas de jefes: solo los vencidos, en el orden del mapa, antes de las habilidades y la página final', () => {
    const d = calcularPresentacion(alumnos, victorias, [])
    expect(d.jefesVencidos).toEqual([PRIMER_JEFE, 'guardian-puerta'])
    const esc = armarEscenas(d)
    const k = esc.findIndex((e) => e.tipo === 'jefes')
    expect(k).toBe(esc.length - 3)
    expect(esc[k + 1].tipo).toBe('blandas')
    expect(esc[esc.length - 1]).toEqual({ tipo: 'despedida', fecha: '21 de diciembre' })
  })

  it('las letras grandes tienen 5 filas', () => {
    expect(letrasGrandes('14').split('\n')).toHaveLength(5)
  })
})
