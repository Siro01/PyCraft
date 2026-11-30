'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import type { Database } from 'sql.js'
import Win from '@/components/ui/Win'
import CartaPixel from './CartaPixel'
import CartaVolteo from './CartaVolteo'
import { DUMMY, DUMMY_KO, PixelGrid } from '@/components/game/biblioteca/LibrarySprites'
import { sfx } from '@/lib/game/architect/sound'
import {
  contextoDe, revisarAntesPython, revisarAtaque, revisarSalidaPython,
  type Monigote, type ResultadoAtaque,
} from '@/lib/game/cartas/monigotes'
import type { DisenosMazo } from '@/lib/game/cartas/paleta'
import type { Fila } from '@/lib/game/cartas/reglas'

const CodeMirrorEditor = dynamic(() => import('@/components/game/CodeMirrorEditor'), { ssr: false })

const jersey = 'var(--font-jersey), monospace'
const vt = 'var(--font-text), monospace'
const mono = 'var(--font-mono), monospace'

// La pelea contra un monigote, lo más limpia posible: a la izquierda el
// muñeco de la Biblioteca, su vida y lo que grita; a la derecha una línea de
// consigna, el editor y ⚔. El nombre va en la barra de la ventana. El golpe
// solo entra con el código correcto sobre el mazo propio: la carta que salió
// se da vuelta y le pega. Si no, Rodolfo explica.

interface Props {
  monigote: Monigote
  db: Database
  disenos: DisenosMazo
  /** Rodolfo explica (con calma) por qué no pegó. */
  decir: (texto: string) => void
  onVencer: () => void
  onCerrar: () => void
}

/** `código` entre backticks → <code>. */
function Consigna({ texto }: { texto: string }) {
  return (
    <p style={{ fontFamily: vt, fontSize: 21, lineHeight: 1.2, margin: 0 }}>
      {texto.split('`').map((t, i) => (i % 2
        ? <code key={i} style={{ fontFamily: mono, fontSize: '0.85em', background: 'hsl(var(--surface2))', padding: '0 4px' }}>{t}</code>
        : t))}
    </p>
  )
}

export default function MonigoteFight({ monigote, db, disenos, decir, onVencer, onCerrar }: Props) {
  const total = monigote.ataques.length
  const [n, setN] = useState(0) // golpes dados = ataque en curso
  const ataque = monigote.ataques[Math.min(n, total - 1)]
  const plantilla = (i: number) => { const c = contextoDe(db); return c ? monigote.ataques[i].plantilla(c) : '' }
  const [codigo, setCodigo] = useState(() => plantilla(0))
  const [carta, setCarta] = useState<{ fila: Fila; key: number } | null>(null)
  const [salida, setSalida] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const vida = total - n
  const vencido = vida <= 0

  const golpear = (r: ResultadoAtaque) => {
    if (!r.ok) {
      sfx.miss()
      decir(r.motivo ?? 'No pegó. Revisá el código, no pasa nada.')
      return
    }
    sfx.attack()
    setTimeout(() => sfx.dummyHit(), 320)
    if (r.carta) setCarta({ fila: r.carta, key: Date.now() })
    const sig = n + 1
    setN(sig)
    setSalida(null)
    if (sig >= total) { sfx.victory(); onVencer() } else setCodigo(plantilla(sig))
  }

  const atacar = async () => {
    if (busy || vencido) return
    if (ataque.lang === 'sql') { golpear(revisarAtaque(ataque, db, codigo, n)); return }
    const antes = revisarAntesPython(ataque, codigo)
    const ctx = contextoDe(db)
    if (antes || !ctx) { golpear({ ok: false, motivo: antes ?? 'Todavía no tenés la tabla cartas.' }); return }
    setBusy(true)
    try {
      const [{ runPython }, { reinoDesdeDb }] = await Promise.all([
        import('@/lib/game/executor/pyodide-runner'),
        import('@/lib/game/cartas/puente'),
      ])
      const r = await runPython(codigo, { reino: await reinoDesdeDb(db), limiteSeg: 2, maquinaSql: true })
      setSalida(r.output || null)
      golpear(revisarSalidaPython(ataque, ctx, r.output, r.error))
    } finally {
      setBusy(false)
    }
  }

  const arteDe = (f: Fila) => disenos.frente[String(f.id ?? '')] ?? null
  const dice = vencido ? monigote.derrota : n === 0 && !carta ? monigote.entrada : ataque.grito

  return (
    <div role="dialog" aria-modal="true" aria-label={monigote.nombre}
      style={{ position: 'fixed', inset: 0, zIndex: 45, background: 'hsl(var(--bg) / 0.92)', overflowY: 'auto', padding: '62px 16px 16px' /* debajo del Header (z 50) */ }}>
      <Win title={monigote.nombre.toUpperCase()} active onClose={() => { sfx.close(); onCerrar() }} style={{ maxWidth: 900, margin: '0 auto' }} bodyStyle={{ padding: 18 }}>
        <div className="monigote-pelea">
          {/* El muñeco, su vida y lo que dice */}
          <div className="flex flex-col items-center gap-3">
            <div className={vencido ? 'monigote-escena monigote-escena--ko' : 'monigote-escena'}>
              <div key={n} className={`lib-dummy${n ? ' lib-dummy--hit' : ''}${vencido ? ' lib-dummy--ko' : ''}`}>
                <PixelGrid rows={vencido ? DUMMY_KO : DUMMY} size={170} title={monigote.nombre} />
              </div>
              {carta && !vencido && (
                <div key={carta.key} className="monigote-carta">
                  <CartaVolteo frente={<CartaPixel fila={carta.fila} arte={arteDe(carta.fila)} ancho={64} />}
                    reverso={disenos.reverso} volteo={disenos.volteo} ancho={64} revelada />
                </div>
              )}
            </div>
            <span className="lib-hp-track" role="meter" aria-label="Vida del monigote" aria-valuemin={0} aria-valuemax={total} aria-valuenow={vida}>
              {Array.from({ length: total }, (_, i) => <span key={i} className={i < vida ? 'on' : ''} />)}
            </span>
            <p aria-live="polite" style={{ fontFamily: jersey, fontSize: 20, lineHeight: 1.1, margin: 0, textAlign: 'center' }}>{dice}</p>
          </div>

          {/* Una línea de consigna, el editor y ⚔ */}
          {vencido ? (
            <div className="flex flex-col items-start justify-center gap-4" style={{ minHeight: 200 }}>
              <h2 style={{ fontFamily: jersey, fontSize: 40, lineHeight: 1, margin: 0 }}>¡Vencido!</h2>
              <button type="button" className="cta-btn cta-btn--primary" onClick={() => { sfx.close(); onCerrar() }}>Volver a mi mesa</button>
            </div>
          ) : (
            <div className="flex flex-col gap-3" style={{ minWidth: 0 }}>
              <Consigna texto={ataque.pide} />
              <div style={{ border: '2px solid hsl(var(--tx))' }}>
                <CodeMirrorEditor key={n} value={codigo} onChange={setCodigo} language={ataque.lang}
                  onCtrlEnter={atacar} accentColor={ataque.lang === 'sql' ? '#38BDF8' : '#DC143C'} />
              </div>
              <button type="button" className="cta-btn cta-btn--primary" style={{ alignSelf: 'flex-start' }} onClick={atacar} disabled={busy || !codigo.trim()}>
                {busy ? '…' : '⚔ Atacar'}
              </button>
              {salida && (
                <pre style={{ margin: 0, padding: '8px 10px', maxHeight: 140, overflow: 'auto', border: '2px solid hsl(var(--border2))', fontFamily: mono, fontSize: 13, lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>{salida}</pre>
              )}
            </div>
          )}
        </div>
      </Win>
    </div>
  )
}
