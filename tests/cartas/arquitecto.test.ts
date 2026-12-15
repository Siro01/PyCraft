import { describe, expect, it } from 'vitest'
import { MAZO_ARQUITECTO, MAZOS_CPU, intencionCpu } from '@/lib/game/cartas/cpu'
import { ARQUETIPOS, mazoDe } from '@/lib/game/cartas/balance'
import {
  PLANTILLA_INVOCAR, SOLUCION_INVOCAR, mazoPublicado, revisarInvocar, sqlCartasDesdeFoto, vidaTrasGolpe1, preludioInvocar,
} from '@/lib/game/cartas/arquitecto'
import { alAzar, crearPartida, crearRng, jugarPartida, jugarRonda, porPoder, validarMazo, type Estrategia } from '@/lib/game/cartas/reglas'

/** % de victorias (sin contar empates) de mazos de alumno contra el Arquitecto. */
function victorias(est: Estrategia, partidas = 10000): number {
  const rng = crearRng(11)
  const nombres = Object.keys(ARQUETIPOS)
  let g = 0
  for (let i = 0; i < partidas; i++) {
    const r = jugarPartida(mazoDe(ARQUETIPOS[nombres[i % nombres.length]], rng), MAZO_ARQUITECTO.cartas, est, alAzar, Math.floor(rng() * 2 ** 31))
    if (r.ganador === 'a') g++
  }
  return (100 * g) / partidas
}

describe('el mazo del Arquitecto', () => {
  it('cumple las reglas, suma 22 y tiene dibujo', () => {
    expect(validarMazo(MAZO_ARQUITECTO.cartas.map((c) => ({ ...c }))).problemas).toEqual([])
    expect(MAZO_ARQUITECTO.cartas.reduce((s, c) => s + c.poder, 0)).toBe(22)
    for (const c of MAZO_ARQUITECTO.cartas) expect(MAZO_ARQUITECTO.arte[String(c.id)]?.p.length).toBe(256)
  })
  it('no aparece en la arena de práctica de AreaTrabajo', () => {
    expect(MAZOS_CPU.map((m) => m.id)).not.toContain('arquitecto')
  })
  it('un mazo de alumno de mayor a menor le gana casi siempre; al azar, la mayoría', () => {
    const p = victorias(porPoder)
    const a = victorias(alAzar)
    expect(p).toBeGreaterThanOrEqual(70)
    expect(p).toBeLessThanOrEqual(90)
    expect(a).toBeGreaterThanOrEqual(60)
  })
  it('su intención es la carta que juega', () => {
    const rng = crearRng(3)
    let e = crearPartida(MAZOS_CPU[0].cartas, MAZO_ARQUITECTO.cartas)
    while (!e.ganador) {
      const c = intencionCpu(e, MAZO_ARQUITECTO.estrategia, rng)
      expect(e.manoB.some((x) => x.id === c.id)).toBe(true)
      e = jugarRonda(e, e.manoA[0], c)
    }
  })
})

describe('golpe 1: invocar el mazo', () => {
  const sonda = { vistos: ['Gato', 'Dragón'], estado: 'propia' as const }

  it('la plantilla tiene los tres huecos y la solución los llena', () => {
    expect(PLANTILLA_INVOCAR.match(/___/g)).toHaveLength(3)
    expect(SOLUCION_INVOCAR).toContain('FROM cartas ORDER BY poder DESC')
    expect(SOLUCION_INVOCAR).toContain('print(carta(c))')
  })
  it('pega si usa mi_reino y carta y muestra todas las cartas que trajo', () => {
    expect(revisarInvocar(SOLUCION_INVOCAR, '| Gato 6\n| Dragón 3', sonda)).toEqual({ ok: true })
  })
  it('no pega si falta una carta en la salida', () => {
    expect(revisarInvocar(SOLUCION_INVOCAR, '| Gato 6', sonda).ok).toBe(false)
  })
  it('no pega sin carta() o sin mi_reino() (los comentarios no cuentan)', () => {
    expect(revisarInvocar('for c in mi_reino("SELECT * FROM cartas"):\n    print(c["nombre"])  # carta(c)', 'Gato\nDragón', sonda).ok).toBe(false)
    expect(revisarInvocar('# mi_reino(\nprint(carta(1))', 'Gato\nDragón', sonda).ok).toBe(false)
  })
  it('no pega si la consulta no trajo cartas', () => {
    expect(revisarInvocar(SOLUCION_INVOCAR, '', { vistos: [], estado: 'propia' }).ok).toBe(false)
    expect(revisarInvocar(SOLUCION_INVOCAR, 'x', null).ok).toBe(false)
  })
  it('saca 35 % de la vida y nunca deja al jefe en 0', () => {
    expect(vidaTrasGolpe1(500, 500)).toBe(325)
    expect(vidaTrasGolpe1(500, 100)).toBe(1)
  })
  it('el preludio pasa el código guardado como texto de Python, sin romperlo', () => {
    const p = preludioInvocar('def carta(f):\n    return f"{f[\'nombre\']} \\"hola\\""\n')
    expect(p).toContain('_arq_codigo = "def carta(f):\\n')
    expect(p).toContain('def mi_reino(orden)')
  })
})

describe('puerta y reino.db', () => {
  const filas = [
    { id: 1, nombre: "Gato d'oro", tipo: 'gato', poder: 5, rareza: 'Común', color: 'rayas' },
    { id: 2, nombre: 'B', tipo: 'x', poder: 5, rareza: 'comun', color: 'liso' },
    { id: 3, nombre: 'C', tipo: 'x', poder: 5, rareza: 'comun', color: 'ondas' },
    { id: 4, nombre: 'D', tipo: 'x', poder: 5, rareza: 'comun', color: 'damero' },
    { id: 5, nombre: 'E', tipo: 'x', poder: 5, rareza: 'comun', color: 'liso' },
    { id: 6, nombre: 'F', tipo: 'x', poder: 5, rareza: 'comun', color: 'rayas' },
  ]
  it('sin foto o con un mazo que rompe las reglas, no hay mazo', () => {
    expect(mazoPublicado(null)).toBeNull()
    expect(mazoPublicado({ filas: filas.slice(0, 5) } as never)).toBeNull()
    expect(mazoPublicado({ filas } as never)).toHaveLength(6)
  })
  it('arma la tabla cartas con comillas escapadas', () => {
    const sql = sqlCartasDesdeFoto({ columnas: ['id', 'nombre', 'tipo', 'poder', 'rareza', 'color'], filas })
    expect(sql[0]).toBe('CREATE TABLE cartas ("id", "nombre", "tipo", "poder", "rareza", "color");')
    expect(sql[1]).toContain("'Gato d''oro'")
    expect(sql).toHaveLength(7)
  })
})
