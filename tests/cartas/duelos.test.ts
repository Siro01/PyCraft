import { describe, expect, it } from 'vitest'
import { DUELO, aliasPublico, avanzar, mazoDueloDesdeFoto, problemaJugada, vistaDuelo, type DueloRow, type Jugada } from '@/lib/game/cartas/duelos'
import { mazoCpu } from '@/lib/game/cartas/cpu'
import { filaDeCarta, porPoder, jugarPartida } from '@/lib/game/cartas/reglas'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'

// El duelo en vivo se reproduce siempre desde las elecciones guardadas: los
// tests juegan partidas enteras, con tiempos vencidos y con cada punto de vista.

const A = mazoCpu('tanque').cartas
const B = mazoCpu('jefe').cartas
const T0 = Date.parse('2026-12-09T14:00:00Z')
const seg = (s: number) => T0 + s * 1000

const foto = (over: Partial<FotoPublicada> = {}): FotoPublicada => ({
  titulo: 'Robots', lema: '', alias: 'Toto', equipo: 'PYCRAFT MAÑANA', columnas: [], filas: A.map(filaDeCarta), orden_ids: [],
  python_code: 'print("secreto")', textos_carta: {}, disenos: { frente: {}, reverso: null, volteo: { estilo: 'giro', chispa: null, velocidad: 'normal' } },
  publicado_at: '2026-12-08', ...over,
})

describe('mazo desde la foto', () => {
  it('toma solo lo necesario para pelear, sin el código del alumno', () => {
    const m = mazoDueloDesdeFoto(foto())!
    expect(m.alias).toBe('Toto')
    expect(m.cartas).toHaveLength(6)
    expect(JSON.stringify(m)).not.toContain('secreto')
  })

  it('sin alias dice "Sin alias" (nunca el nombre) y un mazo roto no pelea', () => {
    expect(aliasPublico('  ')).toBe('Sin alias')
    expect(mazoDueloDesdeFoto(foto({ alias: '' }))!.alias).toBe('Sin alias')
    expect(mazoDueloDesdeFoto(foto({ filas: A.slice(0, 3).map(filaDeCarta) }))).toBeNull()
    expect(mazoDueloDesdeFoto(null)).toBeNull()
  })
})

describe('las rondas', () => {
  it('antes de que elijan, espera; con una sola elección no se revela nada', () => {
    let av = avanzar(A, B, [], T0, seg(3))
    expect(av.ronda).toBe(0)
    expect(av.limite).toBe(seg(DUELO.inicioSeg + DUELO.rondaSeg))
    const j: Jugada = { ronda: 0, lado: 'a', carta_id: A[0].id, auto: false, at: seg(8) }
    av = avanzar(A, B, [j], T0, seg(9))
    expect(av.estado.rondas).toHaveLength(0)
    expect(av.elegidas.a?.carta_id).toBe(A[0].id)
    expect(problemaJugada(av, 'a', A[1].id)).toMatch(/Ya elegiste/)
    expect(problemaJugada(av, 'b', 999)).toMatch(/no está en tu mano/)
    expect(problemaJugada(av, 'b', B[0].id)).toBeNull()
  })

  it('con las dos elecciones se juega la ronda con el motor de REGLAS', () => {
    const js: Jugada[] = [
      { ronda: 0, lado: 'a', carta_id: A[0].id, auto: false, at: seg(8) },
      { ronda: 0, lado: 'b', carta_id: B[2].id, auto: false, at: seg(10) },
    ]
    const av = avanzar(A, B, js, T0, seg(11))
    expect(av.estado.rondas).toHaveLength(1)
    expect(av.estado.rondas[0].cartaB.id).toBe(B[2].id)
    expect(av.ronda).toBe(1)
    // La ronda siguiente arranca después de la pausa de la animación.
    expect(av.limite).toBe(seg(10 + DUELO.pausaSeg + DUELO.rondaSeg))
  })

  it('si nadie elige, al vencer el tiempo juegan las más fuertes y termina igual que porPoder', () => {
    const av = avanzar(A, B, [], T0, seg(3600))
    expect(av.estado.ganador).not.toBeNull()
    expect(av.limite).toBeNull()
    expect(av.nuevas).toHaveLength(10)
    expect(av.nuevas.every((j) => j.auto)).toBe(true)
    const igual = jugarPartida(A, B, porPoder, porPoder, 1)
    expect(av.estado.ganador).toBe(igual.ganador)
    // Reproducir con las automáticas ya guardadas da lo mismo y no agrega nada.
    const otra = avanzar(A, B, av.nuevas, T0, seg(3600))
    expect(otra.nuevas).toHaveLength(0)
    expect(otra.estado.puntosA).toBe(av.estado.puntosA)
  })

  it('si uno solo no elige, juega su más fuerte y el otro su elegida', () => {
    const debil = [...A].sort((x, y) => x.poder - y.poder)[0]
    const js: Jugada[] = [{ ronda: 0, lado: 'a', carta_id: debil.id, auto: false, at: seg(6) }]
    const av = avanzar(A, B, js, T0, seg(DUELO.inicioSeg + DUELO.rondaSeg + 1))
    expect(av.estado.rondas).toHaveLength(1)
    expect(av.estado.rondas[0].cartaA.id).toBe(debil.id)
    expect(av.nuevas).toEqual([expect.objectContaining({ lado: 'b', auto: true })])
  })
})

describe('lo que ve cada uno', () => {
  const row: DueloRow = {
    id: 'd1', player_a: 'u-a', player_b: 'u-b', stake: 5, status: 'active',
    mazo_a: mazoDueloDesdeFoto(foto({ alias: 'Toto' })), mazo_b: { ...mazoDueloDesdeFoto(foto({ alias: 'Luli', filas: B.map(filaDeCarta) }))! },
    seed: 7, started_at: new Date(T0).toISOString(), ganador: null, motivo: null,
  }

  it('cada uno se ve como "yo" y no ve la carta secreta del otro', () => {
    const js: Jugada[] = [{ ronda: 0, lado: 'a', carta_id: A[0].id, auto: false, at: seg(8) }]
    const va = vistaDuelo(row, js, 'u-a', seg(9))!
    const vb = vistaDuelo(row, js, 'u-b', seg(9))!
    expect(va.yo.alias).toBe('Toto')
    expect(vb.yo.alias).toBe('Luli')
    expect(va.mia).toBe(A[0].id)
    expect(vb.mia).toBeNull()
    expect(vb.rivalListo).toBe(true)
    expect(JSON.stringify(vb.rondas)).not.toContain(String(A[0].id) + ',')
    expect(vistaDuelo(row, js, 'u-c', seg(9))).toBeNull()
  })

  it('al terminar, cada uno ve su resultado', () => {
    const av = avanzar(A, B, [], T0, seg(3600))
    const va = vistaDuelo(row, av.nuevas, 'u-a', seg(3600))!
    const vb = vistaDuelo(row, av.nuevas, 'u-b', seg(3600))!
    expect(va.rondas).toHaveLength(5)
    expect(va.rondas[0]).toEqual({ mia: vb.rondas[0].suya, suya: vb.rondas[0].mia })
    if (av.estado.ganador === 'empate') expect([va.resultado, vb.resultado]).toEqual(['empate', 'empate'])
    else expect([va.resultado, vb.resultado].sort()).toEqual(['gane', 'perdi'])
  })

  it('si alguien se rinde, vale el ganador guardado', () => {
    const v = vistaDuelo({ ...row, status: 'finished', ganador: 'b', motivo: 'abandono' }, [], 'u-a', seg(20))!
    expect(v.resultado).toBe('perdi')
    expect(v.limite).toBeNull()
  })
})
