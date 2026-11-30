import { describe, expect, it } from 'vitest'
import { CALENDARIO_CARTAS, CLASES_CARTAS, MINUTOS_CLASE, PASOS_CARTAS, diaCorto } from '@/lib/game/cartas/paso-a-paso'

// La guía de la Planificación va por clase: cada paso tiene que estar en una
// sola clase, y en orden (así la numeración corre de corrido).

describe('Las cartas, paso a paso', () => {
  it('cada paso está en una sola clase, en el mismo orden', () => {
    expect(CLASES_CARTAS.flatMap((c) => c.pasos)).toEqual(PASOS_CARTAS)
  })

  it('ninguna clase queda vacía y cada una dice cuándo es', () => {
    for (const c of CLASES_CARTAS) {
      expect(c.pasos.length, c.titulo).toBeGreaterThan(0)
      expect(c.fechas, c.titulo).toBeTruthy()
      expect(c.tramos.reduce((t, x) => t + x.min, 0), `${c.titulo}: minutos`).toBe(MINUTOS_CLASE)
    }
    expect(CLASES_CARTAS.map((c) => c.titulo)).toEqual(['Proyecto 1', 'Proyecto 2', 'Proyecto 3', 'Terminar y publicar'])
    expect(CLASES_CARTAS[0].fechas).toMatch(/^mar 1\/12/)
    expect(CLASES_CARTAS[1].fechas).toMatch(/^2\/12 mañana · 3\/12 tarde/)
  })
})

describe('Calendario por turno', () => {
  const dia = (iso: string) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).getDay() }

  it('va en orden y cada clase cae en un día de su turno (mañana mar/mié, tarde mar/jue)', () => {
    for (let i = 1; i < CALENDARIO_CARTAS.length; i++) expect(CALENDARIO_CARTAS[i].fecha > CALENDARIO_CARTAS[i - 1].fecha).toBe(true)
    for (const d of CALENDARIO_CARTAS) {
      if (d.feriado || d.manana?.startsWith('Muestra')) continue
      if (d.manana) expect([2, 3], d.fecha).toContain(dia(d.fecha))
      if (d.tarde) expect([2, 4], d.fecha).toContain(dia(d.fecha))
    }
  })

  it('cada turno tiene, en orden, los 3 Proyectos, terminar, el torneo y la muestra', () => {
    for (const t of ['manana', 'tarde'] as const) {
      const clases = CALENDARIO_CARTAS.filter((d) => !d.feriado).map((d) => d[t]).filter(Boolean)
      expect(clases, t).toEqual(['Proyecto 1', 'Proyecto 2', 'Proyecto 3', 'Terminar y publicar', 'Torneo', 'Muestra + Arquitecto'])
    }
  })

  it('nombra el día corto', () => {
    expect(diaCorto('2026-12-01')).toBe('mar 1/12')
    expect(diaCorto('2026-12-18')).toBe('vie 18/12')
  })
})
