'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useAvatares } from '@/components/game/avatar/useAvatar'
import AvatarPixel from '@/components/game/avatar/AvatarPixel'
import { PixelGrid } from '@/components/game/items/ItemSprites'
import { avatarDeEjemplo, type AvatarDatos } from '@/lib/game/avatar/avatar'
import { abrirCanalAula, abrirCanalLocal, type CanalFiesta, type MensajeFiesta } from '@/lib/game/fiesta/canal'
import {
  conteo, echar, empezarPregunta, foto, nuevaPartida, preguntaActual, ranking, responder, restanteMs, revelar,
  siguiente, todosRespondieron, unir, verMarcador, PODIO_VISIBLE, SIN_SENAL_MS, type Partida, type Puesto,
} from '@/lib/game/fiesta/juego'
import { preguntasDePartida, PREGUNTAS } from '@/lib/game/fiesta/preguntas'
import { CARPA_ROWS, Confeti, Forma, Jugador, Opcion, RodolfoDice, jersey, texto } from './piezas'

// La pantalla del docente en el proyector: abre la fiesta para un aula, junta a
// los chicos, pasa las preguntas y muestra el podio. Es la dueña de la partida
// (se guarda en esta PC: si se recarga, sigue donde estaba).
//
// Privacidad: en el proyector solo apodos (los elige cada chico) y nunca la
// tabla entera: el podio muestra los primeros PODIO_VISIBLE; cada chico ve su
// puesto exacto en su propia PC.

export interface AulaFiesta { id: string; nombre: string; turno: string }

const LATIDO_MS = 2000
const CLAVE = (aula: string) => `pysql:fiesta-host:${aula}`
const LOCAL = 'local'

type Cantidad = 10 | 20 | 'todas'

function guardar(aula: string, p: Partida | null) {
  try {
    if (p) localStorage.setItem(CLAVE(aula), JSON.stringify(p))
    else localStorage.removeItem(CLAVE(aula))
  } catch { /* sin localStorage, la partida vive solo en esta pestaña */ }
}
function leer(aula: string): Partida | null {
  try {
    const raw = localStorage.getItem(CLAVE(aula))
    return raw ? (JSON.parse(raw) as Partida) : null
  } catch { return null }
}

export default function FiestaHost({ aulas, bots = false }: { aulas: AulaFiesta[] | null; bots?: boolean }) {
  const local = aulas === null
  const [aula, setAula] = useState<string | null>(local ? LOCAL : null)
  const [cantidad, setCantidad] = useState<Cantidad>(20)
  const [partida, setPartida] = useState<Partida | null>(null)
  const ref = useRef<Partida | null>(null)
  const canal = useRef<CanalFiesta | null>(null)
  const [conectado, setConectado] = useState(false)
  const [, tic] = useState(0)
  const seq = useRef(0)
  /** Última vez que se supo de cada PC (hola, ping o respuesta). */
  const vistos = useRef(new Map<string, number>())
  /** Los que se quedaron sin internet en la pregunta que corre: si no contestan, no pierden la racha. */
  const cortados = useRef({ clave: '', uids: new Set<string>() })

  const enviarFoto = useCallback(() => {
    const p = ref.current
    if (!p || !canal.current) return
    const ahora = Date.now()
    seq.current = Math.max(ahora, seq.current + 1)
    canal.current.enviar({ t: 'foto', foto: foto(p, ahora, seq.current) })
  }, [])

  const visto = (uid: string) => { vistos.current.set(uid, Date.now()) }
  const sinSenal = useCallback((p: Partida): Set<string> => {
    const ahora = Date.now()
    // Los bots de prueba no mandan ping: nunca cuentan como sin conexión.
    return new Set(Object.keys(p.jugadores).filter((uid) => !uid.startsWith('bot-') && ahora - (vistos.current.get(uid) ?? 0) > SIN_SENAL_MS))
  }, [])
  const cortadosDe = (p: Partida): Set<string> => {
    const c = cortados.current
    return c.clave === `${p.id}:${p.idx}` ? c.uids : new Set()
  }

  const cambiar = useCallback((fn: (p: Partida) => Partida) => {
    const antes = ref.current
    if (!antes) return
    const p = fn(antes)
    if (p === antes) return
    ref.current = p
    setPartida(p)
    if (aula) guardar(aula, p)
    enviarFoto()
  }, [aula, enviarFoto])

  // Lo que llega de las PCs de los chicos.
  const alMensaje = useCallback((m: MensajeFiesta) => {
    if (m.t === 'ping') visto(m.uid)
    else if (m.t === 'hola') { visto(m.uid); cambiar((p) => unir(p, m.uid, m.apodo, local ? m.avatar : null)) }
    else if (m.t === 'resp' && ref.current && m.partida === ref.current.id) { visto(m.uid); cambiar((p) => responder(p, m.uid, m.idx, m.op, Date.now(), m.ms)) }
  }, [cambiar, local])
  const alMensajeRef = useRef(alMensaje)
  useEffect(() => { alMensajeRef.current = alMensaje }, [alMensaje])

  // Al elegir el aula: retoma la partida guardada (si había) y abre el canal.
  useEffect(() => {
    if (!aula) return
    const previa = leer(aula)
    if (previa) {
      ref.current = previa
      setPartida(previa)
      // Recién abierta la pantalla: a todos se les da un rato para volver a avisar que están.
      for (const uid of Object.keys(previa.jugadores)) visto(uid)
    }
    let cerrado = false
    const onMsg = (m: MensajeFiesta) => alMensajeRef.current(m)
    const listo = () => { setConectado(true); canal.current?.enviar({ t: 'quien' }); enviarFoto() }
    if (local) canal.current = abrirCanalLocal(onMsg, listo)
    else void abrirCanalAula(aula, onMsg, listo).then((c) => { if (cerrado) c.cerrar(); else canal.current = c })
    const latido = setInterval(enviarFoto, LATIDO_MS)
    // Si se le cortó internet a esta PC, al volver se rearma el canal.
    const volvio = () => canal.current?.reabrir()
    window.addEventListener('online', volvio)
    return () => { cerrado = true; clearInterval(latido); window.removeEventListener('online', volvio); canal.current?.cerrar(); canal.current = null; setConectado(false) }
  }, [aula, local, enviarFoto])

  // Cada segundo: quién se quedó sin internet (se ve en la pantalla).
  useEffect(() => {
    if (!partida) return
    const id = setInterval(() => tic((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [partida])

  // Reloj de la pregunta: se revela sola al terminar el tiempo o cuando contestaron todos.
  const fase = partida?.fase
  useEffect(() => {
    if (fase !== 'pregunta') return
    const id = setInterval(() => {
      tic((n) => n + 1)
      const p = ref.current
      if (!p || p.fase !== 'pregunta') return
      const sin = sinSenal(p)
      const clave = `${p.id}:${p.idx}`
      if (cortados.current.clave !== clave) cortados.current = { clave, uids: new Set() }
      for (const uid of sin) cortados.current.uids.add(uid)
      if (restanteMs(p, Date.now()) <= 0 || todosRespondieron(p)) cambiar((x) => revelar(x, cortadosDe(x)))
    }, 250)
    return () => clearInterval(id)
  }, [fase, cambiar, sinSenal])  // eslint-disable-line react-hooks/exhaustive-deps

  // Bots de prueba (/dev/fiesta?bots=1): contestan solos, a veces bien.
  useEffect(() => {
    if (!bots || fase !== 'pregunta' || !partida) return
    const q = preguntaActual(partida)
    if (!q) return
    const ids = Object.keys(partida.jugadores).filter((id) => id.startsWith('bot-'))
    const timers = ids.map((id, k) => setTimeout(() => {
      const bien = typeof q.correcta === 'number' && ((k * 7 + partida.idx * 3) % 10) < 6
      const op = bien ? (q.correcta as number) : (k + partida.idx) % q.opciones.length
      cambiar((p) => responder(p, id, p.idx, op, Date.now()))
    }, 1200 + ((k * 1700 + partida.idx * 900) % (q.segundos * 700))))
    return () => timers.forEach(clearTimeout)
  }, [bots, fase, partida?.idx]) // eslint-disable-line react-hooks/exhaustive-deps

  const abrir = () => {
    const p = nuevaPartida(`f${Date.now().toString(36)}`, preguntasDePartida(cantidad))
    ref.current = p
    setPartida(p)
    if (aula) guardar(aula, p)
    enviarFoto()
    canal.current?.enviar({ t: 'quien' })
  }
  const terminar = () => {
    if (!window.confirm('¿Cerrar la fiesta? Se borra esta partida de la pantalla.')) return
    if (ref.current) canal.current?.enviar({ t: 'cerrar', partida: ref.current.id })
    ref.current = null
    setPartida(null)
    if (aula) guardar(aula, null)
  }

  // Avatares: en el aula, de la base (respeta los que el docente ocultó); en la prueba, los que mandó cada pestaña.
  const uids = useMemo(() => Object.keys(partida?.jugadores ?? {}), [partida?.jugadores])
  const deLaBase = useAvatares(local ? [] : uids)
  const avatarDe = useCallback((uid: string): AvatarDatos | null => (local ? partida?.jugadores[uid]?.avatar ?? null : deLaBase.get(uid) ?? null), [local, partida?.jugadores, deLaBase])

  // La acción principal (también con Enter o la barra espaciadora).
  const principal = useMemo((): { label: string; run: () => void } | null => {
    if (!partida) return null
    switch (partida.fase) {
      case 'sala': return Object.keys(partida.jugadores).length > 0 ? { label: 'Empezar', run: () => cambiar((p) => empezarPregunta(p, Date.now())) } : null
      case 'pregunta': return { label: 'Revelar ya', run: () => cambiar((x) => revelar(x, cortadosDe(x))) }
      case 'revelar': return { label: 'Ver el podio', run: () => cambiar(verMarcador) }
      case 'marcador': return { label: partida.idx + 1 >= partida.preguntas.length ? 'Podio final' : 'Siguiente pregunta', run: () => cambiar((p) => siguiente(p, Date.now())) }
      case 'podio': return null
    }
  }, [partida, cambiar])  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && principal && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); principal.run() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [principal])

  // ── Elegir aula y largo ──
  if (!partida) {
    return (
      <Pantalla barra={<span>{aula && aula !== LOCAL ? aulas?.find((a) => a.id === aula)?.nombre : local ? 'Prueba sin cuenta' : ''}</span>}>
        <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 16px', display: 'grid', gap: 26 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <PixelGrid rows={CARPA_ROWS} size={96} />
            <div>
              <div style={{ fontFamily: jersey, fontSize: 64, lineHeight: 0.9 }}>FIESTA DE DESPEDIDA</div>
              <div style={{ fontFamily: texto, fontSize: 18, color: 'hsl(var(--tx2))', marginTop: 6 }}>{PREGUNTAS.length} preguntas de todo el taller, con Rodolfo de presentador.</div>
            </div>
          </div>
          {!local && (
            <Grupo titulo="Aula">
              {(aulas ?? []).map((a) => (
                <Chip key={a.id} on={aula === a.id} onClick={() => setAula(a.id)}>{a.nombre}{a.turno ? ` · ${a.turno}` : ''}</Chip>
              ))}
            </Grupo>
          )}
          <Grupo titulo="Largo">
            <Chip on={cantidad === 10} onClick={() => setCantidad(10)}>Corta · 11 preguntas</Chip>
            <Chip on={cantidad === 20} onClick={() => setCantidad(20)}>Media · 21</Chip>
            <Chip on={cantidad === 'todas'} onClick={() => setCantidad('todas')}>Todas · {PREGUNTAS.length}</Chip>
          </Grupo>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <Boton onClick={abrir} disabled={!aula}>Abrir la fiesta ▸</Boton>
            {!local && <Link href="/fiesta/guia" style={{ fontFamily: texto, fontSize: 16, color: 'hsl(var(--tx2))' }}>Guía para el docente</Link>}
          </div>
        </div>
      </Pantalla>
    )
  }

  const q = preguntaActual(partida)
  const jugadores = Object.values(partida.jugadores)
  // En el proyector, solo los que ya sumaron: nadie queda expuesto con un 0.
  const tabla = ranking(partida).filter((r) => r.puntos > 0)
  const restan = Math.ceil(restanteMs(partida, Date.now()) / 1000)
  const sin = sinSenal(partida)
  const sinTexto = sin.size ? ` · ${sin.size} sin conexión` : ''

  const barra = (
    <>
      <span>{local ? 'Prueba' : aulas?.find((a) => a.id === aula)?.nombre}</span>
      {partida.fase !== 'sala' && partida.fase !== 'podio' && <span>Pregunta {partida.idx + 1} de {partida.preguntas.length}</span>}
      <span>{jugadores.length} en la fiesta{sinTexto}{!conectado ? ' · conectando…' : ''}</span>
      {bots && partida.fase === 'sala' && (
        <button type="button" className="os-tray-link" onClick={() => {
          const base = Object.keys(partida.jugadores).filter((id) => id.startsWith('bot-')).length
          cambiar((p) => [0, 1, 2, 3, 4].reduce((acc, k) => unir(acc, `bot-${base + k}`, ['Pixel', 'Slime', 'Golem', 'Byte', 'Tortuga', 'Nube', 'Rayo', 'Mate'][(base + k) % 8] + (base + k), avatarDeEjemplo(base + k)), p))
        }}>+5 bots</button>
      )}
      <button type="button" className="os-tray-link" onClick={terminar}>Cerrar fiesta</button>
    </>
  )

  return (
    <Pantalla barra={barra} accion={principal}>
      {partida.fase === 'sala' && (
        <div style={{ display: 'grid', gap: 28, padding: '28px 24px', maxWidth: 1400, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            <PixelGrid rows={CARPA_ROWS} size={120} />
            <div>
              <div style={{ fontFamily: jersey, fontSize: 'clamp(48px, 6vw, 92px)', lineHeight: 0.85 }}>FIESTA DE DESPEDIDA</div>
              <div style={{ fontFamily: texto, fontSize: 'clamp(18px, 1.8vw, 28px)', marginTop: 10 }}>
                Entrá al mapa → <b>Acto IV</b> → la <b>carpa</b> del circo, y elegí tu apodo.
              </div>
            </div>
          </div>
          <RodolfoDice size={140} fontSize={24}>
            {jugadores.length === 0
              ? '¡Bienvenidos a la fiesta! Soy Rodolfo y hoy presento yo. Estamos esperando a los primeros invitados...'
              : jugadores.length < 4
                ? '¡Ya llegan los invitados! Cuando estén todos, arrancamos.'
                : `¡${jugadores.length} programadores en la fiesta! Cuando el profe diga, arrancamos.`}
          </RodolfoDice>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {jugadores.map((j) => (
              <Jugador key={j.uid} apodo={j.apodo} avatar={avatarDe(j.uid)} size={40} fontSize={22}
                sinSenal={sin.has(j.uid)}
                title={sin.has(j.uid) ? 'Sin conexión: cuando vuelva, sigue con sus puntos' : 'Sacar de la fiesta'}
                onClick={() => { if (window.confirm(`¿Sacar a «${j.apodo}» de la fiesta?`)) cambiar((p) => echar(p, j.uid)) }}
              />
            ))}
          </div>
        </div>
      )}

      {partida.fase === 'pregunta' && q && (
        <div style={{ display: 'grid', gap: 22, padding: '22px 28px', maxWidth: 1500, margin: '0 auto', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Tema tema={q.tema} />
              <div style={{ fontFamily: texto, fontSize: 'clamp(26px, 3vw, 48px)', lineHeight: 1.15, fontWeight: 700, marginTop: 8 }}>{q.texto}</div>
            </div>
            <Reloj s={restan} />
          </div>
          {q.codigo && <pre className="fiesta-codigo" style={{ fontSize: 'clamp(20px, 2.1vw, 34px)', justifySelf: 'start', minWidth: 'min(100%, 520px)' }}>{q.codigo}</pre>}
          <Opciones opciones={q.opciones} />
          <div style={{ fontFamily: jersey, fontSize: 30, textAlign: 'right' }}>
            {Object.keys(partida.respuestas).length} de {jugadores.length} contestaron{sinTexto}
          </div>
        </div>
      )}

      {(partida.fase === 'revelar') && q && (
        <div style={{ display: 'grid', gap: 22, padding: '22px 28px', maxWidth: 1500, margin: '0 auto', width: '100%' }}>
          <div style={{ fontFamily: texto, fontSize: 'clamp(22px, 2.4vw, 38px)', lineHeight: 1.15, fontWeight: 700 }}>{q.texto}</div>
          <Barras conteo={conteo(partida)} correcta={q.correcta} />
          <Opciones opciones={q.opciones} correcta={q.correcta} />
          <RodolfoDice size={130} fontSize={26}>{q.dice}</RodolfoDice>
        </div>
      )}

      {partida.fase === 'marcador' && (
        <div style={{ display: 'grid', gap: 22, padding: '28px', maxWidth: 1100, margin: '0 auto', width: '100%' }}>
          {tabla.length === 0
            ? <RodolfoDice size={130} fontSize={26}>¡Esta no la sacó nadie! Tranquilos: la próxima sale.</RodolfoDice>
            : <>
              <div style={{ fontFamily: jersey, fontSize: 'clamp(44px, 5vw, 80px)', lineHeight: 0.9 }}>LOS PRIMEROS {Math.min(PODIO_VISIBLE, tabla.length)}</div>
              <ListaPodio puestos={tabla.slice(0, PODIO_VISIBLE)} avatarDe={avatarDe} />
            </>}
          <div style={{ fontFamily: texto, fontSize: 20, color: 'hsl(var(--tx2))' }}>Tu puesto exacto está en tu pantalla.</div>
        </div>
      )}

      {partida.fase === 'podio' && (
        <div style={{ position: 'relative', display: 'grid', gap: 26, padding: '24px 28px', maxWidth: 1300, margin: '0 auto', width: '100%' }}>
          <Confeti />
          <div style={{ fontFamily: jersey, fontSize: 'clamp(52px, 6vw, 100px)', lineHeight: 0.85, textAlign: 'center' }}>¡GRACIAS POR ESTE AÑO!</div>
          <Podio puestos={tabla} avatarDe={avatarDe} />
          {tabla.length > 3 && <ListaPodio puestos={tabla.slice(3, PODIO_VISIBLE)} avatarDe={avatarDe} chico />}
          <RodolfoDice size={130} fontSize={24}>
            Fue un honor presentar esta fiesta. Ahora ya saben programar en Python y en SQL: lo que sigue lo construyen ustedes. ¡Oink!
          </RodolfoDice>
        </div>
      )}
    </Pantalla>
  )
}

// ── Piezas de la pantalla ──────────────────────────────────────────────────

function Pantalla({ children, barra, accion }: { children: React.ReactNode; barra: React.ReactNode; accion?: { label: string; run: () => void } | null }) {
  return (
    <div className="desk-theme" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', color: 'hsl(var(--tx))', background: 'hsl(var(--bg))', backgroundImage: 'radial-gradient(hsl(var(--tx) / 0.14) 1px, transparent 1px)', backgroundSize: '14px 14px' }}>
      <div className="program-bar" style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '6px 14px', borderBottom: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))', fontFamily: texto, fontSize: 15, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: jersey, fontSize: 20 }}>PYCRAFT OS · FIESTA</span>
        <span style={{ flex: 1 }} />
        {barra}
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>{children}</div>
      {accion && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 20px', borderTop: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))' }}>
          <Boton onClick={accion.run}>{accion.label} ▸</Boton>
        </div>
      )}
    </div>
  )
}

function Boton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="os-enter"
      style={{ fontFamily: jersey, fontSize: 30, padding: '6px 22px', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.45 : 1, background: 'hsl(var(--accent))', color: 'var(--on-accent)', border: '2px solid hsl(var(--tx))', boxShadow: '4px 4px 0 hsl(var(--tx) / 0.25)' }}>
      {children}
    </button>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ fontFamily: jersey, fontSize: 24 }}>{titulo}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{children}</div>
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      style={{ fontFamily: texto, fontSize: 17, padding: '8px 14px', cursor: 'pointer', border: '2px solid hsl(var(--tx))', background: on ? 'hsl(var(--tx))' : 'hsl(var(--surface))', color: on ? 'hsl(var(--bg))' : 'hsl(var(--tx))' }}>
      {children}
    </button>
  )
}

const TEMAS: Record<string, string> = { python: 'Python', sql: 'SQL', mixto: 'Python + SQL', taller: 'Del taller' }
function Tema({ tema }: { tema: string }) {
  return <span style={{ fontFamily: jersey, fontSize: 22, padding: '1px 10px', border: '2px solid hsl(var(--tx))', background: tema === 'taller' ? 'hsl(var(--accent))' : 'hsl(var(--surface))', color: tema === 'taller' ? 'var(--on-accent)' : 'hsl(var(--tx))' }}>{TEMAS[tema] ?? tema}</span>
}

function Reloj({ s }: { s: number }) {
  return (
    <div className={s <= 5 ? 'fiesta-latido' : undefined} aria-live="off"
      style={{ fontFamily: jersey, fontSize: 'clamp(56px, 6vw, 96px)', lineHeight: 1, minWidth: '1.6em', textAlign: 'center', border: '2px solid hsl(var(--tx))', background: s <= 5 ? 'hsl(var(--accent))' : 'hsl(var(--surface))', color: s <= 5 ? 'var(--on-accent)' : 'hsl(var(--tx))', padding: '6px 12px', boxShadow: '4px 4px 0 hsl(var(--tx) / 0.2)' }}>
      {s}
    </div>
  )
}

function Opciones({ opciones, correcta }: { opciones: string[]; correcta?: number | 'todas' }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 460px), 1fr))', gap: 14 }}>
      {opciones.map((o, i) => (
        <Opcion key={i} i={i} disabled grande
          estado={correcta === undefined ? null : correcta === 'todas' || correcta === i ? 'correcta' : 'apagada'}>
          {o}
        </Opcion>
      ))}
    </div>
  )
}

function Barras({ conteo: c, correcta }: { conteo: number[]; correcta: number | 'todas' }) {
  const max = Math.max(1, ...c)
  return (
    <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end', justifyContent: 'center', height: 'clamp(120px, 20vh, 220px)' }}>
      {c.map((n, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 90, height: '100%', justifyContent: 'flex-end' }}>
          <span style={{ fontFamily: jersey, fontSize: 34, lineHeight: 1 }}>{n}</span>
          <div className={`fiesta-barra${correcta === 'todas' || correcta === i ? ' fiesta-barra--correcta' : ''}`} style={{ height: `${Math.max(4, (n / max) * 66)}%` }} />
          <Forma i={i} escala={4} invertida />
        </div>
      ))}
    </div>
  )
}

function ListaPodio({ puestos, avatarDe, chico = false }: { puestos: Puesto[]; avatarDe: (uid: string) => AvatarDatos | null; chico?: boolean }) {
  return (
    <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: chico ? 8 : 12 }}>
      {puestos.map((p, i) => (
        <li key={p.uid} className="fiesta-entra" style={{ ['--retraso' as string]: `${i * 120}ms`, display: 'flex', alignItems: 'center', gap: 16, padding: chico ? '6px 14px' : '10px 16px', border: '2px solid hsl(var(--tx))', background: p.puesto === 1 && !chico ? 'hsl(var(--tx))' : 'hsl(var(--surface))', color: p.puesto === 1 && !chico ? 'hsl(var(--bg))' : 'hsl(var(--tx))', boxShadow: '4px 4px 0 hsl(var(--tx) / 0.18)' } as React.CSSProperties}>
          <span style={{ fontFamily: jersey, fontSize: chico ? 30 : 44, minWidth: '1.4em' }}>{p.puesto}</span>
          <AvatarPixel avatar={avatarDe(p.uid)} size={chico ? 36 : 52} placeholder />
          <span style={{ fontFamily: texto, fontSize: chico ? 22 : 30, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.apodo}</span>
          <span style={{ fontFamily: jersey, fontSize: chico ? 30 : 42 }}>{p.puntos.toLocaleString('es-AR')}</span>
        </li>
      ))}
    </ol>
  )
}

/** El podio final: 2.º, 1.º y 3.º en escalones. */
function Podio({ puestos, avatarDe }: { puestos: Puesto[]; avatarDe: (uid: string) => AvatarDatos | null }) {
  const orden = [puestos[1], puestos[0], puestos[2]]
  const alto = [150, 220, 110]
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 14, minHeight: 360 }}>
      {orden.map((p, k) => p && (
        <div key={p.uid} className="fiesta-escalon" style={{ ['--retraso' as string]: `${[400, 900, 0][k]}ms`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: 'clamp(150px, 18vw, 240px)' } as React.CSSProperties}>
          <AvatarPixel avatar={avatarDe(p.uid)} size={k === 1 ? 96 : 72} placeholder />
          <span style={{ fontFamily: texto, fontSize: k === 1 ? 30 : 24, fontWeight: 700, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.apodo}</span>
          <span style={{ fontFamily: jersey, fontSize: 26 }}>{p.puntos.toLocaleString('es-AR')}</span>
          <div style={{ width: '100%', height: alto[k], border: '2px solid hsl(var(--tx))', background: k === 1 ? 'hsl(var(--accent))' : 'hsl(var(--surface))', color: k === 1 ? 'var(--on-accent)' : 'hsl(var(--tx))', display: 'flex', justifyContent: 'center', paddingTop: 8, fontFamily: jersey, fontSize: 64, lineHeight: 1, boxShadow: '4px 4px 0 hsl(var(--tx) / 0.2)' }}>
            {p.puesto}
          </div>
        </div>
      ))}
    </div>
  )
}
