'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Win from '@/components/ui/Win'
import { Diamonds } from '@/components/ui/DiamondIcon'
import { sfx } from '@/lib/game/architect/sound'
import type { LobbyDuelo, Stake } from '@/lib/game/cartas/duelos'
import type { TransporteDuelo } from '@/lib/game/cartas/duelo-cliente'
import ArenaCartas from './ArenaCartas'

const jersey = 'var(--font-jersey), monospace'
const vt = 'var(--font-text), monospace'

// ─── Duelo de mazos en vivo ─────────────────────────────────────────────────
// Lo mínimo: los retos (el que me llegó, el que mandé), la lista de compañeros
// del aula con mazo publicado (solo alias y título) y, durante el duelo, la
// misma arena de siempre con el rival en otra PC. El servidor manda: la
// pantalla solo muestra lo que él dice y le avisa qué carta elegí.

interface Props {
  transporte: TransporteDuelo
  /** Rodolfo explica (con calma) cuando algo no se puede. */
  decir: (texto: string) => void
  onCerrar: () => void
}

const Cuanto = ({ n }: { n: Stake }) => (n ? <Diamonds n={n} size={14} /> : <span>amistoso</span>)

/** Segundos que faltan para `hasta` (ms del servidor), corrigiendo la diferencia de reloj. */
function useFaltan(hasta: number | null, ahoraServidor: number | null) {
  const desfase = useRef(0)
  useEffect(() => { if (ahoraServidor) desfase.current = ahoraServidor - Date.now() }, [ahoraServidor])
  const [, tic] = useState(0)
  useEffect(() => {
    if (!hasta) return
    const t = setInterval(() => tic((x) => x + 1), 500)
    return () => clearInterval(t)
  }, [hasta])
  return hasta ? Math.max(0, Math.ceil((hasta - (Date.now() + desfase.current)) / 1000)) : null
}

export default function DueloCartas({ transporte, decir, onCerrar }: Props) {
  const [lobby, setLobby] = useState<LobbyDuelo | null>(null)
  /** El duelo que se está mirando (ref: el pedido siempre lleva el actual). */
  const dueloId = useRef<string | null>(null)
  const [stake, setStake] = useState<Stake>(0)
  const [busy, setBusy] = useState(false)
  const [rendirse, setRendirse] = useState(false)
  const [falla, setFalla] = useState<string | null>(null)
  const pidiendo = useRef(false)

  const refrescar = useCallback(async (lista = false) => {
    if (pidiendo.current) return
    pidiendo.current = true
    try {
      const pedido = dueloId.current
      const l = await transporte.lobby({ lista, duelo: pedido })
      // Si mientras tanto se volvió a la lista, esta respuesta ya no sirve.
      if (dueloId.current !== pedido) return
      setLobby((prev) => (lista || !prev ? l : { ...l, rivales: prev.rivales, bloqueo: prev.bloqueo, maxStake: prev.maxStake }))
      if (l.duelo) dueloId.current = l.duelo.id
      setFalla(null)
    } catch (e) {
      setFalla(e instanceof Error ? e.message : 'Sin conexión.')
    } finally {
      pidiendo.current = false
    }
  }, [transporte])

  useEffect(() => { void refrescar(true) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Mientras hay duelo o reto, se pregunta seguido; si no, cada tanto.
  const vivo = !!lobby?.duelo && lobby.duelo.status === 'active'
  const esperando = !!lobby?.saliente || !!lobby?.entrante
  useEffect(() => {
    const t = setInterval(() => void refrescar(false), vivo || esperando ? 1500 : 6000)
    return () => clearInterval(t)
  }, [refrescar, vivo, esperando])

  const hacer = async (a: Parameters<TransporteDuelo['accion']>[0], ok?: () => void) => {
    if (busy) return
    setBusy(true)
    const r = await transporte.accion(a)
    setBusy(false)
    if (r.error) { sfx.miss(); decir(r.error) } else { ok?.(); if (r.id) dueloId.current = r.id }
    await refrescar(a.accion !== 'jugar')
  }

  const duelo = lobby?.duelo ?? null
  const faltanRonda = useFaltan(duelo?.limite ?? null, lobby?.ahora ?? null)
  const reto = lobby?.saliente ?? lobby?.entrante ?? null
  const faltanReto = useFaltan(reto?.vence ?? null, lobby?.ahora ?? null)

  // Al terminar un duelo por diamantes, el saldo se pone al día.
  const avisado = useRef<string | null>(null)
  useEffect(() => {
    if (!duelo?.resultado || avisado.current === duelo.id) return
    avisado.current = duelo.id
    if (duelo.stake && !transporte.prueba) void import('@/lib/storage/cloud-sync').then((m) => m.syncArenaStats())
  }, [duelo, transporte.prueba])

  const volver = () => {
    sfx.close()
    dueloId.current = null
    setRendirse(false)
    setLobby((l) => (l ? { ...l, duelo: null } : l))
    void refrescar(true)
  }

  const cuerpo = () => {
    if (!lobby) return <p style={{ fontFamily: vt, fontSize: 20, margin: 0 }}>{falla ?? 'cargando…'}</p>

    // ── Durante el duelo (y su final) ──────────────────────────────────────
    if (duelo) {
      const abandono = duelo.motivo === 'abandono'
      return (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3" style={{ fontFamily: jersey, fontSize: 20, lineHeight: 1 }}>
            <span>vs {duelo.rival.alias}</span>
            <span className="label-mono"><Cuanto n={duelo.stake} /></span>
            {duelo.status === 'active' && faltanRonda !== null && (
              <span role="timer" aria-label={`Quedan ${faltanRonda} segundos para elegir`} title="Si no elegís, juega tu carta más fuerte">⏱ {faltanRonda}</span>
            )}
            {duelo.status === 'active' && (
              <button type="button" className="sys-tool" disabled={busy}
                onClick={() => { if (rendirse) void hacer({ accion: 'rendirse', id: duelo.id }); else { sfx.click(); setRendirse(true) } }}>
                {rendirse ? '¿seguro? me rindo' : 'rendirse'}
              </button>
            )}
          </div>
          {abandono ? (
            <div className="flex flex-col items-center gap-3" style={{ border: '2px solid hsl(var(--tx))', padding: 16 }}>
              <div style={{ fontFamily: jersey, fontSize: 40, lineHeight: 1 }}>{duelo.resultado === 'gane' ? '¡GANASTE!' : 'TE RENDISTE'}</div>
              <p style={{ fontFamily: vt, fontSize: 20, margin: 0 }}>{duelo.resultado === 'gane' ? `${duelo.rival.alias} se rindió.` : 'La próxima sale mejor.'}</p>
              <button type="button" className="cta-btn cta-btn--primary" onClick={volver}>Volver a la lista</button>
            </div>
          ) : (
            <ArenaCartas
              key={duelo.id}
              seed={duelo.seed}
              a={{ nombre: 'Vos', titulo: duelo.yo.titulo, cartas: duelo.yo.cartas, arte: duelo.yo.arte, reverso: duelo.yo.reverso, volteo: duelo.yo.volteo, gritos: duelo.yo.gritos, control: { tipo: 'humano' } }}
              b={{ nombre: duelo.rival.alias, titulo: duelo.rival.titulo, cartas: duelo.rival.cartas, arte: duelo.rival.arte, reverso: duelo.rival.reverso, volteo: duelo.rival.volteo, gritos: duelo.rival.gritos, control: { tipo: 'remoto' } }}
              remoto={{
                rondas: duelo.rondas.map((r) => ({ a: r.mia, b: r.suya })),
                rivalListo: duelo.rivalListo,
                onElegir: (c) => void hacer({ accion: 'jugar', id: duelo.id, carta: c.id }),
              }}
              acciones={<button type="button" className="sys-tool" onClick={volver}>Volver a la lista</button>}
            />
          )}
        </div>
      )
    }

    // ── La lista ────────────────────────────────────────────────────────────
    const rivales = lobby.rivales ?? []
    return (
      <div className="flex flex-col gap-3" style={{ maxWidth: 560 }}>
        {lobby.entrante && (
          <div className="flex flex-wrap items-center gap-2" role="alert" style={{ border: '2px solid hsl(var(--tx))', padding: '8px 10px' }}>
            <span style={{ fontFamily: jersey, fontSize: 22, lineHeight: 1, flex: 1 }}>{lobby.entrante.alias} te reta · <Cuanto n={lobby.entrante.stake} /></span>
            {faltanReto !== null && <span className="label-mono">{faltanReto} s</span>}
            <button type="button" className="sys-tool sys-tool--solid" disabled={busy} onClick={() => void hacer({ accion: 'aceptar', id: lobby.entrante!.id }, () => sfx.confirm())}>aceptar</button>
            <button type="button" className="sys-tool" disabled={busy} onClick={() => void hacer({ accion: 'rechazar', id: lobby.entrante!.id })}>no</button>
          </div>
        )}
        {lobby.saliente && (
          <div className="flex flex-wrap items-center gap-2" role="status" style={{ border: '2px dashed hsl(var(--tx))', padding: '8px 10px' }}>
            <span style={{ fontFamily: jersey, fontSize: 22, lineHeight: 1, flex: 1 }}>esperando a {lobby.saliente.alias}… <Cuanto n={lobby.saliente.stake} /></span>
            {faltanReto !== null && <span className="label-mono">{faltanReto} s</span>}
            <button type="button" className="sys-tool" disabled={busy} onClick={() => void hacer({ accion: 'cancelar', id: lobby.saliente!.id })}>cancelar</button>
          </div>
        )}

        {lobby.bloqueo ? (
          <p style={{ fontFamily: vt, fontSize: 19, margin: 0 }}>{lobby.bloqueo}</p>
        ) : !lobby.saliente && (
          <>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Por cuántos diamantes">
              {([0, 5, 10] as Stake[]).map((n) => (
                <button key={n} type="button" className="sys-tool" aria-pressed={stake === n} disabled={n > lobby.maxStake}
                  title={n > lobby.maxStake ? 'Hoy no te alcanzan los diamantes para eso' : n ? `Retarse por ${n} diamantes` : 'Sin diamantes'}
                  onClick={() => { sfx.click(); setStake(n) }}>
                  <Cuanto n={n} />
                </button>
              ))}
              <span className="flex-1" />
              <button type="button" className="sys-tool" disabled={busy || !rivales.length}
                onClick={() => { const r = rivales[Math.floor(Math.random() * rivales.length)]; if (r) void hacer({ accion: 'retar', rival: r.id, stake }, () => sfx.open()) }}>
                al azar
              </button>
            </div>
            {rivales.length ? (
              <div className="flex flex-col" role="list" aria-label="Compañeros con mazo publicado">
                {rivales.map((r) => (
                  <button key={r.id} type="button" role="listitem" className="sys-row" disabled={busy}
                    style={{ gridTemplateColumns: 'minmax(0, 1fr) auto', padding: '6px 8px' }}
                    onClick={() => void hacer({ accion: 'retar', rival: r.id, stake }, () => sfx.open())}>
                    <span className="truncate" style={{ fontFamily: vt, fontSize: 19, lineHeight: 1 }}>{r.alias} <span style={{ color: 'hsl(var(--tx3))' }}>· {r.titulo}</span></span>
                    <span style={{ fontFamily: jersey, fontSize: 18 }}>⚔</span>
                  </button>
                ))}
              </div>
            ) : (
              <p style={{ fontFamily: vt, fontSize: 19, margin: 0 }}>Todavía nadie de tu aula publicó su mazo.</p>
            )}
          </>
        )}
        {falla && <p className="sys-sub" style={{ margin: 0 }}>{falla}</p>}
      </div>
    )
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Duelo de mazos" style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'hsl(var(--bg) / 0.92)', overflowY: 'auto', padding: 16 }}>
      <Win title={transporte.prueba ? 'DUELO.EXE · prueba' : 'DUELO.EXE'} active onClose={() => { sfx.close(); onCerrar() }} style={{ maxWidth: duelo ? 1100 : 640, margin: '0 auto' }} bodyStyle={{ padding: 16 }}>
        {cuerpo()}
      </Win>
    </div>
  )
}
