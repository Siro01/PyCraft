import { describe, expect, it } from 'vitest'
import {
  echar, empezarPregunta, foto, limpiarApodo, nuevaPartida, puntosPorTiempo, ranking, responder, revelar, siguiente,
  todosRespondieron, unir, verMarcador, APODO_MAX, PUNTOS_MAX, PUNTOS_MIN,
} from '@/lib/game/fiesta/juego'
import { mezclarOpciones, preguntasDePartida, PREGUNTAS, PREGUNTA_FINAL_ID } from '@/lib/game/fiesta/preguntas'

const T0 = 1_000_000

function partidaCon(n = 3) {
  let p = nuevaPartida('t', preguntasDePartida(4))
  for (let i = 0; i < n; i++) p = unir(p, `u${i}`, `Chico ${i}`, null)
  return empezarPregunta(p, T0)
}

describe('preguntas', () => {
  it('todas tienen 2 a 4 opciones, una correcta válida y lo que dice Rodolfo', () => {
    const ids = new Set<string>()
    for (const q of PREGUNTAS) {
      expect(ids.has(q.id), q.id).toBe(false)
      ids.add(q.id)
      expect(q.opciones.length).toBeGreaterThanOrEqual(2)
      expect(q.opciones.length).toBeLessThanOrEqual(4)
      if (q.correcta !== 'todas') expect(q.opciones[q.correcta]).toBeTruthy()
      expect(q.dice.length).toBeGreaterThan(10)
    }
  })

  it('nunca usan las palabras prohibidas ni el emoji de diamante', () => {
    const todo = JSON.stringify(PREGUNTAS).toLowerCase()
    expect(todo).not.toMatch(/apost|💎/)
  })

  it('la de despedida va siempre al final y todas las respuestas valen', () => {
    const corta = preguntasDePartida(5)
    expect(corta).toHaveLength(6)
    expect(corta.at(-1)!.id).toBe(PREGUNTA_FINAL_ID)
    expect(preguntasDePartida('todas')).toHaveLength(PREGUNTAS.length)
  })

  it('mezclar mueve la correcta pero sigue apuntando al mismo texto, y es siempre igual', () => {
    let movidas = 0
    for (const q of PREGUNTAS) {
      if (q.correcta === 'todas') continue
      const m = mezclarOpciones(q)
      expect(m.opciones[m.correcta as number]).toBe(q.opciones[q.correcta])
      expect(mezclarOpciones(q)).toEqual(m)
      if (m.correcta !== 0) movidas++
    }
    expect(movidas).toBeGreaterThan(PREGUNTAS.length / 2)
  })
})

describe('partida', () => {
  it('apodo: corto, prolijo y nunca vacío', () => {
    expect(limpiarApodo('   Dragón    7  ')).toBe('Dragón 7')
    expect(limpiarApodo('x'.repeat(40))).toHaveLength(APODO_MAX)
    expect(limpiarApodo('   ')).toBe('Sin apodo')
  })

  it('más rápido, más puntos (entre 500 y 1000)', () => {
    expect(puntosPorTiempo(0, 20000)).toBe(PUNTOS_MAX)
    expect(puntosPorTiempo(20000, 20000)).toBe(PUNTOS_MIN)
    expect(puntosPorTiempo(99999, 20000)).toBe(PUNTOS_MIN)
    expect(puntosPorTiempo(5000, 20000)).toBeGreaterThan(puntosPorTiempo(10000, 20000))
  })

  it('una respuesta por chico, solo en la pregunta que corre y a tiempo', () => {
    let p = partidaCon(2)
    p = responder(p, 'u0', 0, 1, T0 + 1000)
    const otra = responder(p, 'u0', 0, 2, T0 + 2000)
    expect(otra.respuestas.u0.op).toBe(1)
    expect(responder(p, 'u1', 5, 0, T0 + 1000)).toBe(p)
    expect(responder(p, 'nadie', 0, 0, T0 + 1000)).toBe(p)
    expect(responder(p, 'u1', 0, 9, T0 + 1000)).toBe(p)
    expect(responder(p, 'u1', 0, 0, T0 + 999_999)).toBe(p)
    expect(todosRespondieron(p)).toBe(false)
    expect(todosRespondieron(responder(p, 'u1', 0, 0, T0 + 3000))).toBe(true)
  })

  it('al revelar: la correcta suma, la incorrecta no resta, la racha da un plus', () => {
    let p = partidaCon(2)
    const bien = p.preguntas[0].correcta as number
    p = responder(p, 'u0', 0, bien, T0)
    p = responder(p, 'u1', 0, (bien + 1) % p.preguntas[0].opciones.length, T0)
    p = revelar(p)
    expect(p.jugadores.u0.puntos).toBe(PUNTOS_MAX)
    expect(p.jugadores.u1.puntos).toBe(0)
    expect(p.jugadores.u0.racha).toBe(1)
    // Segunda bien al toque: 1000 + plus de racha.
    p = siguiente(verMarcador(p), T0 + 60_000)
    p = responder(p, 'u0', 1, p.preguntas[1].correcta as number, T0 + 60_000)
    p = revelar(p)
    expect(p.jugadores.u0.puntos).toBe(PUNTOS_MAX * 2 + 100)
  })

  it('el ranking ordena por puntos y los empatados comparten puesto', () => {
    let p = partidaCon(3)
    const bien = p.preguntas[0].correcta as number
    p = responder(p, 'u0', 0, bien, T0)
    p = responder(p, 'u2', 0, bien, T0)
    p = revelar(p)
    const r = ranking(p)
    expect(r.map((x) => x.puesto)).toEqual([1, 1, 3])
    expect(r[2].uid).toBe('u1')
  })

  it('la foto no muestra la correcta mientras se contesta, y sí al revelar', () => {
    let p = partidaCon(1)
    const f1 = foto(p, T0 + 1000)
    expect(f1.correcta).toBeNull()
    expect(f1.pregunta).not.toHaveProperty('correcta')
    expect(f1.restanteMs).toBe(p.preguntas[0].segundos * 1000 - 1000)
    p = revelar(responder(p, 'u0', 0, p.preguntas[0].correcta as number, T0))
    const f2 = foto(p, T0 + 2000)
    expect(f2.correcta).toBe(p.preguntas[0].correcta)
    expect(f2.tabla.u0[2]).toBe(1)
  })

  it('después de la última pregunta viene el podio', () => {
    let p = partidaCon(1)
    for (let i = 0; i < p.preguntas.length; i++) p = siguiente(verMarcador(revelar(p)), T0)
    expect(p.fase).toBe('podio')
  })

  it('el echado sale de la partida y no vuelve a entrar solo', () => {
    let p = echar(partidaCon(2), 'u1')
    expect(p.jugadores.u1).toBeUndefined()
    p = unir(p, 'u1', 'Otro apodo', null)
    expect(p.jugadores.u1).toBeUndefined()
    expect(foto(p, T0).echados).toContain('u1')
  })
})

describe('cortes de internet', () => {
  it('una respuesta demorada por un corte vale si se eligió a tiempo (y cuenta como mínimo la mitad del tiempo)', () => {
    const p = partidaCon(2)
    const lim = p.preguntas[0].segundos * 1000
    const tarde = T0 + lim + 5000
    // Sin el tiempo del alumno: llegó tarde, no vale.
    expect(responder(p, 'u0', 0, 1, tarde).respuestas.u0).toBeUndefined()
    // Eligió a los 2 s según su PC: vale, pero no más rápido que la mitad.
    const r = responder(p, 'u0', 0, 1, tarde, 2000).respuestas.u0
    expect(r).toEqual({ op: 1, ms: lim / 2 })
    // Dice que eligió después del límite: no vale.
    expect(responder(p, 'u0', 0, 1, tarde, lim + 1).respuestas.u0).toBeUndefined()
    // A tiempo de verdad: manda el reloj del docente, no el del alumno.
    expect(responder(p, 'u0', 0, 1, T0 + 3000, 0).respuestas.u0!.ms).toBe(3000)
    // Llegó a tiempo pero demorada por un corte: cuenta lo que tardó en elegir (con el mismo tope).
    expect(responder(p, 'u0', 0, 1, T0 + lim - 500, 1000).respuestas.u0!.ms).toBe(lim / 2)
    expect(responder(p, 'u0', 0, 1, T0 + lim - 500, lim * 0.8).respuestas.u0!.ms).toBe(lim * 0.8)
  })

  it('al que se le cortó y no contestó no pierde la racha y la foto lo marca', () => {
    let p = partidaCon(2)
    const q = p.preguntas[0]
    const ok = q.correcta === 'todas' ? 0 : q.correcta
    p = responder(p, 'u0', 0, ok, T0 + 1000)
    p = responder(p, 'u1', 0, ok, T0 + 1000)
    p = siguiente(verMarcador(revelar(p)), T0 + 30_000)
    expect(p.jugadores.u1.racha).toBe(1)
    const r = revelar(p, new Set(['u1']))
    expect(r.jugadores.u1.racha).toBe(1)
    expect(r.jugadores.u1.ultima).toMatchObject({ cortado: true, gano: 0 })
    expect(r.jugadores.u0.racha).toBe(0)
    expect(foto(r, T0).tabla.u1[2]).toBe(-2)
  })

  it('cada foto lleva número y hora de envío', () => {
    const f = foto(partidaCon(1), T0 + 5, 42)
    expect(f.seq).toBe(42)
    expect(f.enviada).toBe(T0 + 5)
  })
})
