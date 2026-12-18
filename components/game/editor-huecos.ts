import { Decoration, EditorView, WidgetType, keymap } from '@codemirror/view'
import { Prec, StateEffect, StateField, type EditorState } from '@codemirror/state'
import { invertedEffects } from '@codemirror/commands'
import { unirHuecos, type Hueco } from '@/lib/game/huecos'

// Los huecos con guía dentro de CodeMirror (la lógica del texto: lib/game/huecos).

class Guia extends WidgetType {
  constructor(readonly texto: string) { super() }
  eq(o: Guia) { return o.texto === this.texto }
  toDOM() {
    const s = document.createElement('span')
    s.className = 'cm-hueco'
    s.textContent = this.texto
    return s
  }
  ignoreEvent() { return false }
}

export const ponerHuecos = StateEffect.define<Hueco[]>()

export const campoHuecos = StateField.define<Hueco[]>({
  create: () => [],
  update(huecos, tr) {
    for (const e of tr.effects) if (e.is(ponerHuecos)) return e.value.filter((h) => h.to <= tr.newDoc.length)
    if (!tr.docChanged) return huecos
    return huecos.flatMap((h) => {
      // Si se borró el renglón entero, el hueco se va con él.
      let borrado = false
      tr.changes.iterChangedRanges((from, to) => { if (from < h.from && to > h.to) borrado = true })
      return borrado ? [] : [{ ...h, from: tr.changes.mapPos(h.from, -1), to: tr.changes.mapPos(h.to, 1) }]
    })
  },
  provide: (f) => EditorView.decorations.from(f, (huecos) => Decoration.set(
    huecos.filter((h) => h.from === h.to).map((h) => Decoration.widget({ widget: new Guia(h.guia), side: 1 }).range(h.from)),
    true,
  )),
})

/** El código como lo ve el resto del juego: con ___ en lo que falta. */
export const textoConHuecos = (state: EditorState) => unirHuecos(state.doc.toString(), state.field(campoHuecos, false) ?? [])

/** Borrar en un hueco vacío no se come el código de al lado. */
const enHuecoVacio = (view: EditorView) => {
  const s = view.state.selection.main
  return s.empty && view.state.field(campoHuecos).some((h) => h.from === h.to && h.from === s.head)
}

export function huecosConGuia(iniciales: Hueco[]) {
  return [
    campoHuecos.init(() => iniciales),
    // Deshacer un borrado grande también trae de vuelta los huecos que se fueron.
    invertedEffects.of((tr) => {
      const antes = tr.startState.field(campoHuecos)
      return tr.docChanged && tr.state.field(campoHuecos).length < antes.length ? [ponerHuecos.of(antes)] : []
    }),
    Prec.high(keymap.of([{ key: 'Backspace', run: enHuecoVacio }, { key: 'Delete', run: enHuecoVacio }])),
    EditorView.domEventHandlers({
      mousedown(e, view) {
        const el = (e.target as HTMLElement).closest?.('.cm-hueco')
        if (!el) return false
        e.preventDefault()
        view.dispatch({ selection: { anchor: view.posAtDOM(el) } })
        view.focus()
        return true
      },
    }),
    EditorView.theme({
      '.cm-hueco': { color: 'hsl(var(--tx3))', fontWeight: 'normal', borderBottom: '2px dashed hsl(var(--tx3))', cursor: 'text' },
    }),
  ]
}
