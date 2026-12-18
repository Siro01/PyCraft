import { describe, expect, it } from 'vitest'
import { EditorState } from '@codemirror/state'
import { history, undo } from '@codemirror/commands'
import { separarHuecos, unirHuecos } from '@/lib/game/huecos'
import { huecosConGuia, textoConHuecos } from '@/components/game/editor-huecos'
import { GUIAS_INVOCAR, PLANTILLA_INVOCAR, SOLUCION_INVOCAR } from '@/lib/game/cartas/arquitecto'

const abrir = () => {
  const { doc, huecos } = separarHuecos(PLANTILLA_INVOCAR, GUIAS_INVOCAR)
  return EditorState.create({ doc, extensions: [history(), huecosConGuia(huecos)] })
}

describe('huecos con guía', () => {
  it('ida y vuelta: sin escribir nada, el código sigue teniendo los ___', () => {
    const { doc, huecos } = separarHuecos(PLANTILLA_INVOCAR, GUIAS_INVOCAR)
    expect(doc).not.toContain('___')
    expect(huecos.map((h) => h.guia)).toEqual([...GUIAS_INVOCAR])
    expect(unirHuecos(doc, huecos)).toBe(PLANTILLA_INVOCAR)
  })

  it('las guías orientan pero no son la respuesta', () => {
    for (const g of GUIAS_INVOCAR) expect(['cartas', 'poder', 'carta']).not.toContain(g)
  })

  it('completar los tres huecos da la solución; borrar uno lo vuelve a marcar', () => {
    let s = abrir()
    for (const [marca, texto] of [['FROM ', 'cartas'], ['ORDER BY ', 'poder'], ['print(', 'carta']] as const) {
      let i = s.doc.toString().indexOf(marca) + marca.length
      for (const ch of texto) s = s.update({ changes: { from: i++, insert: ch } }).state
    }
    expect(textoConHuecos(s)).toBe(SOLUCION_INVOCAR)
    const i = s.doc.toString().indexOf('poder')
    s = s.update({ changes: { from: i, to: i + 5 } }).state
    expect(textoConHuecos(s)).toContain('ORDER BY ___ DESC')
  })

  it('borrar todo y deshacer trae los huecos de vuelta', () => {
    let s = abrir()
    s = s.update({ changes: { from: 0, to: s.doc.length }, userEvent: 'delete.selection' }).state
    expect(textoConHuecos(s)).toBe('')
    undo({ state: s, dispatch: (tr) => { s = tr.state } })
    expect(textoConHuecos(s)).toBe(PLANTILLA_INVOCAR)
  })
})
