import { describe, expect, it } from 'vitest'
import { completarMazo, mazoCompletoValido } from '@/lib/game/cartas/completar'
import { REGLAS } from '@/lib/game/cartas/reglas'

const ok = (filas: Record<string, unknown>[]) => {
  const m = completarMazo(filas)
  expect(m.cartas).toHaveLength(REGLAS.cartasPorMazo)
  expect(mazoCompletoValido(m.cartas)).toBe(true)
  return m
}

describe('completar el mazo de un alumno', () => {
  it('sin cartas: 6 de relleno', () => {
    const m = ok([])
    expect(Object.keys(m.rellenos)).toHaveLength(6)
  })
  it('respeta sus cartas, sus ids y lo que estaba bien', () => {
    const m = ok([{ id: 7, nombre: 'Gato ninja', tipo: 'gato', poder: 6, rareza: 'Rara', color: 'RAYAS' }])
    expect(m.cartas[0]).toMatchObject({ id: 7, nombre: 'Gato ninja', poder: 6, rareza: 'rara', color: 'rayas' })
    expect(Object.keys(m.rellenos)).not.toContain('7')
  })
  it('arregla poder de más, rarezas de más y presupuesto', () => {
    const m = ok([
      { id: 1, nombre: 'A', poder: 99, rareza: 'legendaria', color: 'liso' },
      { id: 2, nombre: 'B', poder: 10, rareza: 'legendaria', color: 'liso' },
      { id: 3, nombre: 'C', poder: 9, rareza: 'epica', color: 'liso' },
      { id: 4, nombre: 'D', poder: 9, rareza: 'epica', color: 'liso' },
      { id: 5, nombre: 'E', poder: 'siete', rareza: 'comun', color: 'nada' },
      { id: 5, nombre: 'F', poder: 1, color: 'ondas' },
      { id: 9, nombre: 'G', poder: 1, rareza: 'comun', color: 'ondas' },
    ])
    expect(m.cartas.map((c) => c.nombre)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
    expect(new Set(m.cartas.map((c) => c.id)).size).toBe(6)
    expect(m.cambios.length).toBeGreaterThan(0)
  })
  it('sin nombre o repetidas no cuentan', () => {
    const m = ok([{ nombre: '' }, { nombre: 'X', poder: 5 }, { nombre: 'x', poder: 5 }])
    expect(m.cartas.filter((c) => c.nombre.toLowerCase() === 'x')).toHaveLength(1)
  })
})
