import { describe, expect, it } from 'vitest'
import { armarArchivoArquitecto, leerArchivoArquitecto } from '@/lib/game/cartas/arquitecto-libre'
import { MAZOS_CPU } from '@/lib/game/cartas/cpu'
import { DISENOS_VACIOS } from '@/lib/game/cartas/paleta'
import { filaDeCarta } from '@/lib/game/cartas/reglas'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'

const foto = (i: number, alias = ''): FotoPublicada => {
  const m = MAZOS_CPU[i % 3]
  return {
    titulo: m.titulo, lema: '', alias, equipo: null, columnas: ['id', 'nombre', 'tipo', 'poder', 'rareza', 'color'],
    filas: m.cartas.map((c) => filaDeCarta(c)), orden_ids: [], python_code: '', textos_carta: {},
    disenos: DISENOS_VACIOS, publicado_at: '',
  }
}
const roto: FotoPublicada = { ...foto(0, 'Roto'), filas: foto(0).filas.slice(0, 2) }

describe('arquitecto.json (el Arquitecto libre)', () => {
  const archivo = armarArchivoArquitecto([
    { userId: '1', turno: 'tarde', alias: 'Tomi', foto: foto(1) },
    { userId: '2', turno: 'mañana', alias: 'perfil', foto: foto(0, 'Juli') },
    { userId: '3', turno: 'mañana', alias: 'Ana', foto: roto },
    { userId: '4', turno: null, alias: 'Docente', foto: foto(2) },
    { userId: '5', turno: 'tarde', alias: 'Sin foto', foto: null },
  ], '2026-12-17')

  it('exporta solo los mazos de mañana y tarde que pueden pelear, con el alias de la foto', () => {
    expect(archivo.mazos.map((m) => [m.turno, m.alias])).toEqual([['mañana', 'Juli'], ['tarde', 'Tomi']])
    expect(archivo.mazos[1].foto.alias).toBe('Tomi')
  })

  it('lo lee por turno y deja afuera lo que no sirve', () => {
    const json = JSON.parse(JSON.stringify(archivo))
    json.mazos.push({ turno: 'noche', alias: 'X', titulo: '', foto: foto(0) }, { turno: 'tarde', alias: 'Roto', titulo: '', foto: roto })
    const d = leerArchivoArquitecto(json)
    expect(d['mañana'].map((m) => m.alias)).toEqual(['Juli'])
    expect(d.tarde.map((m) => m.alias)).toEqual(['Tomi'])
  })

  it('sin archivo o con uno raro, no hay mazos', () => {
    expect(leerArchivoArquitecto(null)).toEqual({ 'mañana': [], tarde: [] })
    expect(leerArchivoArquitecto({ version: 2, mazos: [] })).toEqual({ 'mañana': [], tarde: [] })
  })
})
