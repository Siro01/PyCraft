import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { armarMiMazo, armarPy, codigoPy, nombreArchivo } from '@/lib/game/cartas/mi-mazo'
import { mazoCpu } from '@/lib/game/cartas/cpu'
import { filaDeCarta, validarMazo } from '@/lib/game/cartas/reglas'
import { DISENOS_VACIOS } from '@/lib/game/cartas/paleta'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'

const motor = readFileSync('public/juego/motor.py', 'utf8')
const mazo = mazoCpu('jefe')
const foto: FotoPublicada = {
  titulo: 'Los "Astros"\nimport os', lema: 'Brillan', alias: 'Prueba', equipo: null,
  columnas: ['id', 'nombre', 'tipo', 'poder', 'rareza', 'color', 'sabor'],
  filas: mazo.cartas.map((c) => ({ ...filaDeCarta(c), rareza: c.rareza.toUpperCase(), sabor: null })),
  orden_ids: [], python_code: 'def carta(fila):\n    return f"""{fila[\'nombre\']}"""', textos_carta: {},
  disenos: { ...DISENOS_VACIOS, frente: mazo.arte }, publicado_at: '',
}

describe('qué mazo se lleva', () => {
  it('publicado y válido: tal cual', () => {
    const m = armarMiMazo({ publicado: true, publicado_snapshot: foto }, [])
    expect(m.origen).toBe('publicado')
    expect(m.foto.filas).toEqual(foto.filas)
  })
  it('sin publicar: sus cartas del reino, completadas y válidas', () => {
    const m = armarMiMazo({ titulo: 'Mío' }, [{ id: 1, nombre: 'Rayo', tipo: 'x', poder: 4, rareza: 'comun', color: 'liso' }])
    expect(m.origen).toBe('completado')
    expect(m.foto.filas[0].nombre).toBe('Rayo')
    expect(validarMazo(m.foto.filas).ok).toBe(true)
  })
  it('publicado pero rompe las reglas: se arregla desde lo publicado', () => {
    const rota = { ...foto, filas: foto.filas.map((f) => ({ ...f, poder: 10 })) }
    const m = armarMiMazo({ publicado: true, publicado_snapshot: rota }, [])
    expect(m.origen).toBe('completado')
    expect(m.foto.filas.map((f) => f.nombre)).toEqual(foto.filas.map((f) => f.nombre))
    expect(validarMazo(m.foto.filas).ok).toBe(true)
  })
  it('sin nada: un mazo prestado', () => {
    const m = armarMiMazo(null, [])
    expect(m.origen).toBe('prestado')
    expect(validarMazo(m.foto.filas).ok).toBe(true)
  })
})

describe('el archivo .py', () => {
  const py = armarPy(foto, motor)
  it('lleva sus cartas, su columna inventada, su código y el motor', () => {
    expect(py).toContain('"nombre": "Estrella Fugaz"')
    expect(py).toContain('"rareza": "epica"')
    expect(py).toContain('"sabor": None')
    expect(py).toContain('return f"""{fila[\'nombre\']}"""')
    expect(py).toContain('def principal():')
    expect(py).toContain('Plano Maestro')
  })
  it('un título con saltos de línea no se escapa del comentario', () => {
    expect(py.split('\n').some((l) => l.startsWith('import os'))).toBe(false)
  })
  it('el código se escribe de forma que no pueda cerrar el texto', () => {
    expect(codigoPy("x = '''a'''")).toBe("r\"\"\"\nx = '''a'''\n\"\"\"")
    expect(codigoPy("a = '''b'''\nc = \"\"\"d\"\"\"").startsWith('(\n')).toBe(true)
  })
  it('nombre del archivo', () => {
    expect(nombreArchivo('DEIGARL MAZO')).toBe('mazo_deigarl_mazo.py')
    expect(nombreArchivo('Ñandú: ¡ya!')).toBe('mazo_nandu_ya.py')
    expect(nombreArchivo('★')).toBe('mi_mazo.py')
  })
})
