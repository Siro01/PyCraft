'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Win from '@/components/ui/Win'
import AvatarPixel from '@/components/game/avatar/AvatarPixel'
import { useMiAvatar } from '@/components/game/avatar/useAvatar'
import { PixelGrid } from '@/components/game/items/ItemSprites'
import type { AvatarDatos } from '@/lib/game/avatar/avatar'
import { abrirCanalAula, abrirCanalLocal, type CanalFiesta, type MensajeFiesta } from '@/lib/game/fiesta/canal'
import { APODO_MAX, limpiarApodo, type FotoFiesta } from '@/lib/game/fiesta/juego'
import { CARPA_ROWS, Opcion, RodolfoDice, jersey, puestoTexto, texto } from './piezas'

// La PC del alumno en la Fiesta: elige su apodo, entra y contesta. La pregunta
// grande está en el proyector; acá están las opciones, si le fue bien y su
// puesto (que solo ve él).

const CLAVE_APODO = 'pysql:fiesta-apodo'
const CLAVE_RESP = 'pysql:fiesta-resp'
/** Si en este tiempo no llegó ninguna foto, la fiesta todavía no está abierta (o se cortó internet). */
const SIN_FIESTA_MS = 6000
/** «Sigo acá» al docente. */
const PING_MS = 2500
/** Una foto que llegó con más demora que esto es vieja (quedó trabada en un corte): no se muestra. */
const VIEJA_MS = 3000
/** Las fotos que llegan de golpe se juntan y se muestra solo la última (sin parpadeos). */
const JUNTAR_MS = 120

type Elegida = { partida: string; idx: number; op: number; ms: number }

interface Props {
  /** null = prueba sin cuenta (pestañas del mismo navegador). */
  aulaId: string | null
  uid: string
  /** Sugerencia de apodo (el alias de su mazo, si tiene). */
  apodoSugerido?: string
  /** Solo /dev/fiesta: cada pestaña con un avatar distinto. */
  avatarFijo?: AvatarDatos
}

export default function FiestaAlumno({ aulaId, uid, apodoSugerido = '', avatarFijo }: Props) {
  const propio = useMiAvatar(!avatarFijo)
  const avatar = avatarFijo ?? propio.avatar
  const [apodo, setApodo] = useState('')
  const [dentro, setDentro] = useState(false)
  const [f, setF] = useState<FotoFiesta | null>(null)
  /** Cuándo mandó el docente la foto que se ve, en el reloj de esta PC (para la cuenta regresiva). */
  const [base, setBase] = useState(0)
  const [elegida, setElegida] = useState<Elegida | null>(null)
  const [cerrada, setCerrada] = useState(false)
  const [enLinea, setEnLinea] = useState(true)
  const [, tic] = useState(0)
  const canal = useRef<CanalFiesta | null>(null)
  const ultimoHola = useRef(0)
  const ultimoReenvio = useRef(0)
  const ultimoReabrir = useRef(0)
  /** Última vez que llegó cualquier foto (aunque sea vieja): hay conexión. */
  const ultimaLlegada = useRef(0)
  const ultimaMostrada = useRef(0)
  const visto = useRef<{ partida: string; seq: number } | null>(null)
  const viejas = useRef(new Set<string>())
  const demoras = useRef<number[]>([])
  const pendiente = useRef<{ foto: FotoFiesta; base: number } | null>(null)
  const juntar = useRef<ReturnType<typeof setTimeout> | null>(null)
  const elegidaRef = useRef<Elegida | null>(null)
  const yo = useRef({ apodo: '', avatar: avatar })
  useEffect(() => { yo.current.avatar = avatar }, [avatar])
  useEffect(() => { elegidaRef.current = elegida }, [elegida])

  useEffect(() => {
    try { setApodo(localStorage.getItem(CLAVE_APODO) || apodoSugerido) } catch { setApodo(apodoSugerido) }
    // Si recargó en medio de una pregunta, su respuesta sigue elegida.
    try { const r = localStorage.getItem(CLAVE_RESP); if (r) setElegida(JSON.parse(r) as Elegida) } catch { /* nada */ }
  }, [apodoSugerido])

  const hola = useCallback(() => {
    if (!yo.current.apodo) return
    ultimoHola.current = Date.now()
    canal.current?.enviar({ t: 'hola', uid, apodo: yo.current.apodo, avatar: yo.current.avatar })
  }, [uid])

  const mandarRespuesta = useCallback((e: Elegida) => {
    ultimoReenvio.current = Date.now()
    canal.current?.enviar({ t: 'resp', uid, partida: e.partida, idx: e.idx, op: e.op, ms: e.ms })
  }, [uid])

  const mostrar = useCallback(() => {
    juntar.current = null
    const pend = pendiente.current
    pendiente.current = null
    if (!pend) return
    const m = pend.foto
    ultimaMostrada.current = Date.now()
    setF(m)
    setBase(pend.base)
    setCerrada(false)
    // El docente no me tiene (abrió una partida nueva o recargó): vuelvo a saludar.
    if (yo.current.apodo && !m.tabla[uid] && !m.echados.includes(uid) && Date.now() - ultimoHola.current > 2500) hola()
    // Elegí estando sin internet y al docente no le llegó: se la mando de nuevo.
    const e = elegidaRef.current
    if (e && m.fase === 'pregunta' && e.partida === m.partida && e.idx === m.idx && m.tabla[uid]?.[4] === 0 && Date.now() - ultimoReenvio.current > 1500) mandarRespuesta(e)
  }, [hola, mandarRespuesta, uid])

  const recibirFoto = useCallback((m: FotoFiesta) => {
    const ahora = Date.now()
    ultimaLlegada.current = ahora
    if (viejas.current.has(m.partida)) return
    const v = visto.current
    if (v && v.partida === m.partida && m.seq <= v.seq) return // repetida o desordenada
    // Demora del viaje: la diferencia de relojes se estima con la foto que llegó más rápido.
    const delta = ahora - m.enviada
    demoras.current = [...demoras.current.slice(-19), delta]
    const demora = Math.max(0, delta - Math.min(...demoras.current))
    // Vieja (se trabó en un corte y llegó de golpe): si hay una reciente en pantalla, se ignora.
    if (demora > VIEJA_MS && ahora - ultimaMostrada.current < SIN_FIESTA_MS) return
    if (v && v.partida !== m.partida) viejas.current.add(v.partida)
    visto.current = { partida: m.partida, seq: m.seq }
    pendiente.current = { foto: m, base: ahora - demora }
    if (!juntar.current) juntar.current = setTimeout(mostrar, JUNTAR_MS)
  }, [mostrar])

  const alMensaje = useCallback((m: MensajeFiesta) => {
    if (m.t === 'foto') recibirFoto(m.foto)
    else if (m.t === 'quien') hola()
    else if (m.t === 'cerrar') {
      // Un «cerrar» de una partida vieja que llegó tarde no cierra la de ahora.
      if (visto.current && m.partida !== visto.current.partida) return
      viejas.current.add(m.partida)
      setCerrada(true)
      setF(null)
    }
  }, [hola, recibirFoto])
  const alMensajeRef = useRef(alMensaje)
  useEffect(() => { alMensajeRef.current = alMensaje }, [alMensaje])

  // El canal se abre al entrar a la carpa (antes de elegir apodo ya escucha si hay fiesta).
  useEffect(() => {
    let cerrado = false
    const onMsg = (m: MensajeFiesta) => alMensajeRef.current(m)
    const listo = () => { hola(); const e = elegidaRef.current; if (e) mandarRespuesta(e) }
    if (aulaId === null) canal.current = abrirCanalLocal(onMsg, listo)
    else void abrirCanalAula(aulaId, onMsg, listo).then((c) => { if (cerrado) c.cerrar(); else canal.current = c })
    return () => { cerrado = true; if (juntar.current) clearTimeout(juntar.current); canal.current?.cerrar(); canal.current = null }
  }, [aulaId, hola, mandarRespuesta])

  // Internet: al volver, se rearma el canal y se saluda de nuevo.
  useEffect(() => {
    const sync = () => setEnLinea(navigator.onLine)
    const volvio = () => { sync(); ultimoReabrir.current = Date.now(); canal.current?.reabrir() }
    const visible = () => { if (document.visibilityState === 'visible') hola() }
    sync()
    window.addEventListener('online', volvio)
    window.addEventListener('offline', sync)
    document.addEventListener('visibilitychange', visible)
    return () => { window.removeEventListener('online', volvio); window.removeEventListener('offline', sync); document.removeEventListener('visibilitychange', visible) }
  }, [hola])

  // Reloj (cuenta regresiva y «¿hay fiesta?»), «sigo acá» al docente y, si hace
  // rato que no llega nada estando en línea, se rearma el canal.
  useEffect(() => {
    let ultimoPing = 0
    const id = setInterval(() => {
      tic((n) => n + 1)
      const ahora = Date.now()
      if (yo.current.apodo && ahora - ultimoPing > PING_MS) { ultimoPing = ahora; canal.current?.enviar({ t: 'ping', uid }) }
      const hubo = ultimaLlegada.current > 0
      if (hubo && navigator.onLine && ahora - ultimaLlegada.current > 10_000 && ahora - ultimoReabrir.current > 15_000) {
        ultimoReabrir.current = ahora
        canal.current?.reabrir()
      }
    }, 250)
    return () => clearInterval(id)
  }, [uid])

  const entrar = (e: React.FormEvent) => {
    e.preventDefault()
    const a = limpiarApodo(apodo)
    try { localStorage.setItem(CLAVE_APODO, a) } catch { /* nada */ }
    yo.current.apodo = a
    setApodo(a)
    setDentro(true)
    hola()
  }

  const ahora = Date.now()
  // La foto se toma cuando se mandó: el reloj sigue corriendo acá (aunque se corte internet).
  const restanteLocal = f && f.fase === 'pregunta' ? Math.max(0, f.restanteMs - (ahora - base)) : 0
  const restan = Math.ceil(restanteLocal / 1000)

  const responder = (op: number) => {
    if (!f || !f.pregunta || f.fase !== 'pregunta' || restanteLocal <= 0 || elegida?.idx === f.idx && elegida.partida === f.partida) return
    const e: Elegida = { partida: f.partida, idx: f.idx, op, ms: Math.round(f.pregunta.segundos * 1000 - restanteLocal) }
    setElegida(e)
    elegidaRef.current = e
    try { localStorage.setItem(CLAVE_RESP, JSON.stringify(e)) } catch { /* nada */ }
    mandarRespuesta(e)
  }

  const conectado = enLinea && ahora - ultimaLlegada.current < SIN_FIESTA_MS
  const hayFiesta = !!f && !cerrada && ahora - ultimaMostrada.current < SIN_FIESTA_MS
  const cortado = !!f && !cerrada && !conectado
  const mia = f?.tabla[uid]
  const echado = !!f?.echados.includes(uid)
  const miOp = elegida && f && elegida.partida === f.partida && elegida.idx === f.idx ? elegida.op : null

  // ── Elegir apodo ──
  if (!dentro) {
    return (
      <Marco>
        <form onSubmit={entrar} style={{ display: 'grid', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <PixelGrid rows={CARPA_ROWS} size={72} />
            <div style={{ fontFamily: jersey, fontSize: 44, lineHeight: 0.9 }}>FIESTA DE DESPEDIDA</div>
          </div>
          <RodolfoDice size={96} fontSize={19}>
            {hayFiesta ? '¡Pasá, pasá! Elegí tu apodo para la fiesta. Es lo único que se ve en el proyector.' : 'Elegí tu apodo. Cuando el profe abra la fiesta, entrás solo.'}
          </RodolfoDice>
          <label style={{ display: 'grid', gap: 6, fontFamily: texto, fontSize: 18 }}>
            Tu apodo
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AvatarPixel avatar={avatar} size={44} placeholder />
              <input
                value={apodo}
                onChange={(e) => setApodo(e.target.value.slice(0, APODO_MAX))}
                maxLength={APODO_MAX}
                autoFocus
                placeholder="Ej.: Dragón 7"
                style={{ flex: 1, minWidth: 0, fontFamily: texto, fontSize: 24, padding: '8px 12px', border: '2px solid hsl(var(--tx))', background: 'hsl(var(--bg))', color: 'hsl(var(--tx))' }}
              />
            </span>
          </label>
          <button type="submit" disabled={!apodo.trim()} className="os-enter"
            style={{ justifySelf: 'start', fontFamily: jersey, fontSize: 30, padding: '4px 24px', cursor: 'pointer', background: 'hsl(var(--accent))', color: 'var(--on-accent)', border: '2px solid hsl(var(--tx))', boxShadow: '4px 4px 0 hsl(var(--tx) / 0.25)', opacity: apodo.trim() ? 1 : 0.45 }}>
            Entrar ▸
          </button>
        </form>
      </Marco>
    )
  }

  if (echado) {
    return <Marco><RodolfoDice size={96} fontSize={19}>El profe te sacó de esta fiesta. Hablá con él: si te deja, va a abrir una partida nueva.</RodolfoDice></Marco>
  }

  // ── Se cortó internet: nada de pantallas viejas; solo se puede seguir eligiendo si la pregunta corre ──
  if (cortado && f) {
    const puedeElegir = f.fase === 'pregunta' && !!f.pregunta && restanteLocal > 0 && miOp === null
    if (!puedeElegir) {
      return (
        <Marco>
          <RodolfoDice size={110} fontSize={20}>
            {miOp !== null && f.fase === 'pregunta'
              ? 'Se cortó internet, pero tu respuesta quedó guardada: se manda sola cuando vuelva. ¡No perdés nada!'
              : 'Se cortó internet. Quedate acá: cuando vuelva, seguís con tus puntos. ¡No perdés nada!'}
          </RodolfoDice>
          <Yo apodo={apodo} avatar={avatar} />
        </Marco>
      )
    }
  }

  if ((!hayFiesta && !cortado) || !f) {
    return (
      <Marco>
        <RodolfoDice size={110} fontSize={20}>
          {cerrada ? '¡Se terminó la fiesta! Gracias por venir. ¡Oink!' : 'Todavía no empezó. Quedate acá: cuando el profe abra la fiesta, entrás solo.'}
        </RodolfoDice>
        <Yo apodo={apodo} avatar={avatar} />
      </Marco>
    )
  }

  // ── Sala ──
  if (f.fase === 'sala') {
    return (
      <Marco>
        <RodolfoDice size={110} fontSize={20}>¡Estás adentro! Mirá el proyector: ahí aparece tu apodo. Arrancamos cuando diga el profe.</RodolfoDice>
        <Yo apodo={apodo} avatar={avatar} />
      </Marco>
    )
  }

  // ── Pregunta ──
  if (f.fase === 'pregunta' && f.pregunta) {
    const q = f.pregunta
    return (
      <Marco ancho>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontFamily: jersey, fontSize: 24 }}>
          <span>Pregunta {f.idx + 1} de {f.total}</span>
          <span className={restan <= 5 ? 'fiesta-latido' : undefined} style={{ fontSize: 40, minWidth: '1.6em', textAlign: 'center', border: '2px solid hsl(var(--tx))', background: restan <= 5 ? 'hsl(var(--accent))' : 'hsl(var(--surface))', color: restan <= 5 ? 'var(--on-accent)' : 'hsl(var(--tx))' }}>{restan}</span>
        </div>
        <div style={{ fontFamily: texto, fontSize: 22, lineHeight: 1.2, fontWeight: 700 }}>{q.texto}</div>
        {q.codigo && <pre className="fiesta-codigo" style={{ fontSize: 18 }}>{q.codigo}</pre>}
        {cortado && (
          <div style={{ fontFamily: texto, fontSize: 17, padding: '6px 12px', border: '2px dashed hsl(var(--tx))' }}>
            Sin internet: elegí igual, tu respuesta se manda cuando vuelva.
          </div>
        )}
        {miOp === null ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 12 }}>
            {q.opciones.map((o, i) => <Opcion key={i} i={i} onClick={() => responder(i)} disabled={restan <= 0}>{o}</Opcion>)}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            <Opcion i={miOp} disabled estado="elegida">{q.opciones[miOp]}</Opcion>
            <div style={{ fontFamily: texto, fontSize: 19, color: 'hsl(var(--tx2))' }}>¡Listo! Esperá a que contesten los demás... ({f.respondieron} de {f.jugadores})</div>
          </div>
        )}
      </Marco>
    )
  }

  // ── Revelar / marcador / podio: cómo me fue ──
  const [puntos, puesto, ultima, gano] = mia ?? [0, 0, -1, 0]
  const final = f.fase === 'podio'
  return (
    <Marco>
      {!final && (
        <div className="fiesta-entra" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', border: '2px solid hsl(var(--tx))', background: ultima === 1 ? 'hsl(var(--tx))' : 'hsl(var(--surface))', color: ultima === 1 ? 'hsl(var(--bg))' : 'hsl(var(--tx))' }}>
          <span style={{ fontFamily: jersey, fontSize: 52, lineHeight: 1 }}>{ultima === 1 ? '¡BIEN!' : ultima === 0 ? 'ESTA NO' : ultima === -2 ? 'SE CORTÓ' : 'SIN RESPUESTA'}</span>
          {ultima === 1 && <span style={{ fontFamily: jersey, fontSize: 40 }}>+{gano}</span>}
          {ultima === -2 && <span style={{ fontFamily: texto, fontSize: 17 }}>Se te cortó internet: no te descuenta nada y tu racha sigue.</span>}
        </div>
      )}
      {f.dice && !final && <RodolfoDice size={90} fontSize={18}>{f.dice}</RodolfoDice>}
      {final && <RodolfoDice size={110} fontSize={20}>¡Gracias por este año! Fue un honor ser tu cerdito de los errores. ¡Oink!</RodolfoDice>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px', border: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))', boxShadow: '4px 4px 0 hsl(var(--tx) / 0.18)' }}>
        <AvatarPixel avatar={avatar} size={48} placeholder />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: texto, fontSize: 20, fontWeight: 700 }}>{apodo}</div>
          <div style={{ fontFamily: texto, fontSize: 17, color: 'hsl(var(--tx2))' }}>{final ? 'Terminaste' : 'Vas'} {puesto ? `${puestoTexto(puesto)} de ${f.jugadores}` : '—'}</div>
        </div>
        <span style={{ fontFamily: jersey, fontSize: 44 }}>{puntos.toLocaleString('es-AR')}</span>
      </div>
      {final && <Link href="/dashboard" style={{ fontFamily: texto, fontSize: 17, color: 'hsl(var(--tx2))' }}>Volver al mapa</Link>}
    </Marco>
  )
}

function Marco({ children, ancho = false }: { children: React.ReactNode; ancho?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0' }}>
      <Win title="FIESTA.EXE" active style={{ width: '100%', maxWidth: ancho ? 900 : 620 }} bodyStyle={{ padding: '18px 20px', display: 'grid', gap: 16 }}>
        {children}
      </Win>
    </div>
  )
}

function Yo({ apodo, avatar }: { apodo: string; avatar: AvatarDatos | null }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: texto, fontSize: 22 }}>
      <AvatarPixel avatar={avatar} size={48} placeholder />
      <b>{apodo}</b>
    </div>
  )
}
