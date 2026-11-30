import { describe, expect, it } from 'vitest'
import { CALENDARIO_CARTAS, CLASES_CARTAS, PASOS_CARTAS, diaCorto } from '@/lib/game/cartas/paso-a-paso'

// La guía de la Planificación va por clase: cada paso tiene que estar en una
// sola clase, y en orden (así la numeración corre de corrido).

describe('Las cartas, paso a paso', () => {
  it('cada paso está en una sola clase, en el mismo orden', () => {
    expect(CLASES_CARTAS.flatMap((c) => c.pasos)).toEqual(PASOS_CARTAS)
  })

  it('ninguna clase queda vacía y cada una dice cuándo es', () => {
    for (const c of CLASES_CARTAS) {
      expect(c.pasos.length, c.titulo).toBeGreaterThan(0)
      expect(c.meta, c.titulo).toBeTruthy()
    }
    expect(CLASES_CARTAS.map((c) => c.titulo)).toEqual([
      'Antes: clases de los jefes 8 a 11', 'Proyecto 1', 'Proyecto 2', 'Proyecto 3', 'Clase del Arquitecto',
    ])
  })
})

describe('Calendario por turno', () => {
  const dia = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).getDay() }

  it('va en orden y cada clase cae en un día de su turno (mañana mar/mié, tarde mar/jue)', () => {
    for (let i = 1; i < CALENDARIO_CARTAS.length; i++) expect(CALENDARIO_CARTAS[i].fecha > CALENDARIO_CARTAS[i - 1].fecha).toBe(true)
    for (const d of CALENDARIO_CARTAS) {
      if (d.feriado || d.manana === 'Muestra') continue
      if (d.manana) expect([2, 3], d.fecha).toContain(dia(d.fecha))
      if (d.tarde) expect([2, 4], d.fecha).toContain(dia(d.fecha))
    }
  })

  it('cada turno tiene su Proyecto 1, 2 y 3, el Arquitecto y el torneo antes de la muestra', () => {
    for (const t of ['manana', 'tarde'] as const) {
      const clases = CALENDARIO_CARTAS.map((d) => d[t]).filter(Boolean)
      expect(clases, t).toEqual(expect.arrayContaining(['Proyecto 1', 'Proyecto 2', 'Proyecto 3', 'Arquitecto', 'Torneo', 'Muestra']))
      expect(clases[clases.length - 1], t).toBe('Muestra')
    }
  })

  it('nombra el día corto', () => {
    expect(diaCorto('2026-12-01')).toBe('mar 1/12')
    expect(diaCorto('2026-12-18')).toBe('vie 18/12')
  })
})
