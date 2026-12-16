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
/** Si en este tiempo no llegó ninguna foto, la fiesta todavía no está abierta. */
const SIN_FIESTA_MS = 6000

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
  const [ultimaFoto, setUltimaFoto] = useState(0)
  const [elegida, setElegida] = useState<{ partida: string; idx: number; op: number } | null>(null)
  const [cerrada, setCerrada] = useState(false)
  const [, tic] = useState(0)
  const canal = useRef<CanalFiesta | null>(null)
  const ultimoHola = useRef(0)
  const yo = useRef({ apodo: '', avatar: avatar })
  useEffect(() => { yo.current.avatar = avatar }, [avatar])

  useEffect(() => {
    try { setApodo(localStorage.getItem(CLAVE_APODO) || apodoSugerido) } catch { setApodo(apodoSugerido) }
  }, [apodoSugerido])

  const hola = useCallback(() => {
    if (!yo.current.apodo) return
    ultimoHola.current = Date.now()
    canal.current?.enviar({ t: 'hola', uid, apodo: yo.current.apodo, avatar: yo.current.avatar })
  }, [uid])

  const alMensaje = useCallback((m: MensajeFiesta) => {
    if (m.t === 'foto') {
      setF(m.foto)
      setUltimaFoto(Date.now())
      setCerrada(false)
      // El docente no me tiene (abrió una partida nueva o recargó): vuelvo a saludar.
      if (yo.current.apodo && !m.foto.tabla[uid] && !m.foto.echados.includes(uid) && Date.now() - ultimoHola.current > 2500) hola()
    } else if (m.t === 'quien') {
      hola()
    } else if (m.t === 'cerrar') {
      setCerrada(true)
      setF(null)
    }
  }, [hola, uid])
  const alMensajeRef = useRef(alMensaje)
  useEffect(() => { alMensajeRef.current = alMensaje }, [alMensaje])

  // El canal se abre al entrar a la carpa (antes de elegir apodo ya escucha si hay fiesta).
  useEffect(() => {
    let cerrado = false
    const onMsg = (m: MensajeFiesta) => alMensajeRef.current(m)
    const listo = () => hola()
    if (aulaId === null) canal.current = abrirCanalLocal(onMsg, listo)
    else void abrirCanalAula(aulaId, onMsg, listo).then((c) => { if (cerrado) c.cerrar(); else canal.current = c })
    return () => { cerrado = true; canal.current?.cerrar(); canal.current = null }
  }, [aulaId, hola])

  // Reloj (cuenta regresiva y «¿hay fiesta?»).
  useEffect(() => {
    const id = setInterval(() => tic((n) => n + 1), 250)
    return () => clearInterval(id)
  }, [])

  const entrar = (e: React.FormEvent) => {
    e.preventDefault()
    const a = limpiarApodo(apodo)
    try { localStorage.setItem(CLAVE_APODO, a) } catch { /* nada */ }
    yo.current.apodo = a
    setApodo(a)
    setDentro(true)
    hola()
  }

  const responder = (op: number) => {
    if (!f || !f.pregunta || f.fase !== 'pregunta' || elegida?.idx === f.idx && elegida.partida === f.partida) return
    setElegida({ partida: f.partida, idx: f.idx, op })
    canal.current?.enviar({ t: 'resp', uid, partida: f.partida, idx: f.idx, op })
  }

  const hayFiesta = !!f && Date.now() - ultimaFoto < SIN_FIESTA_MS && !cerrada
  const mia = f?.tabla[uid]
  const echado = !!f?.echados.includes(uid)
  const miOp = elegida && f && elegida.partida === f.partida && elegida.idx === f.idx ? elegida.op : null
  // La foto se toma cuando se mandó: el reloj sigue corriendo acá.
  const restan = f && f.fase === 'pregunta' ? Math.max(0, Math.ceil((f.restanteMs - (Date.now() - ultimaFoto)) / 1000)) : 0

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

  if (!hayFiesta || !f) {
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
          <span style={{ fontFamily: jersey, fontSize: 52, lineHeight: 1 }}>{ultima === 1 ? '¡BIEN!' : ultima === 0 ? 'ESTA NO' : 'SIN RESPUESTA'}</span>
          {ultima === 1 && <span style={{ fontFamily: jersey, fontSize: 40 }}>+{gano}</span>}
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
