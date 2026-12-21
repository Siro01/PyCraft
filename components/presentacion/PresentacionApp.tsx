'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import ArchitectCanvas from '@/components/game/architect/ArchitectCanvas'
import { PixelBitmap, CHEST_CLOSED, ICON_SWORDS } from '@/components/game/architect/desktop/PixelBitmap'
import WallpaperFX from '@/components/landing/WallpaperFX'
import { bandedGradient } from '@/components/ui/PixelFX'
import { armarEscenas, letrasGrandes, temasDePasada, TEMAS_POR_PASADA, type DatosPresentacion, type Escena, type Tema } from '@/lib/game/presentacion'
import CilindroTemas, { duracionCilindro } from './CilindroTemas'
import CubosOla, { duracionCubos, respuestaLista } from './CubosOla'
import LogoEducar from './LogoEducar'
import TerminalTurno, { duracionTurno } from './TerminalTurno'
import MapaCofres, { duracionMapa } from './MapaCofres'
import JefesSecretos, { duracionSecretos } from './JefesSecretos'
import CartasJefes, { duracionCartas } from './CartasJefes'
import HabilidadesBlandas, { duracionBlandas } from './HabilidadesBlandas'
import Despedida, { duracionDespedida } from './Despedida'
import { precargarJefes } from '@/components/game/BossSprite'
import { BOSSES } from '@/lib/game/bosses'

// La página del QR: una presentación que avanza sola (en el proyector queda en
// loop; en el celular se puede tocar para pasar). Los números salen de la foto
// `public/presentacion.json`; sin ella, igual se ven el título, lo que
// aprendieron y la fecha de descarga. Solo totales por turno, nunca nombres.

const jersey = 'var(--font-jersey), monospace'
const MS_ESCENA = 7000
const MS_POR_LINEA = 1800
const MS_LETRA = 28
/** Antes de pasar de escena, el escritorio recibe estos clics solos (ms antes del cambio). */
// El último deja ~2 s: lo que tarda el título desarmado en volver a su lugar.
const CLICS_ANTES = [2700, 2350, 2050]

const banded = { backgroundImage: bandedGradient(), WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' } as const

function duracion(e: Escena) {
  if (e.tipo === 'aprendieron') return duracionCilindro(TEMAS_POR_PASADA)
  if (e.tipo === 'cubos') return duracionCubos()
  if (e.tipo === 'turno') return duracionTurno(e.turno, e.filas)
  if (e.tipo === 'mapa') return duracionMapa(e.cofres)
  if (e.tipo === 'secretos') return duracionSecretos(e.jefes.length)
  if (e.tipo === 'jefes') return duracionCartas(e.jefes.length)
  if (e.tipo === 'despedida') return duracionDespedida()
  if (e.tipo === 'blandas') return duracionBlandas(e.habilidades.length)
  return e.tipo === 'texto' ? Math.max(MS_ESCENA, 2500 + e.lineas.length * MS_POR_LINEA) : MS_ESCENA
}

export default function PresentacionApp() {
  const [datos, setDatos] = useState<DatosPresentacion | null>(null)
  const [i, setI] = useState(0)
  // Cuántas veces dio la vuelta la presentación: el cilindro frena en otros temas cada vez.
  const [vuelta, setVuelta] = useState(0)
  const paradas = useMemo(() => temasDePasada(vuelta), [vuelta])
  const actual = useRef(0)
  // Una vuelta en oscuro y la siguiente en claro. El tema se cambia antes de
  // mostrar la primera escena (así toma los colores nuevos) y no se guarda:
  // al salir de la presentación vuelve el que tenía el navegador.
  const temaBase = useRef<string | null>(null)
  useEffect(() => {
    const raiz = document.documentElement
    temaBase.current = raiz.getAttribute('data-theme')
    raiz.setAttribute('data-theme', 'dark')
    return () => { if (temaBase.current) raiz.setAttribute('data-theme', temaBase.current) }
  }, [])
  const [reduced, setReduced] = useState(false)
  const [tinta, setTinta] = useState<string | null>(null)
  const escenas = useMemo(() => armarEscenas(datos), [datos])
  const escena = escenas[i % escenas.length]
  const areaRef = useRef<HTMLElement>(null)

  // La tinta de la cara de fondo sigue al tema de cada vuelta.
  useEffect(() => {
    const tx = getComputedStyle(document.documentElement).getPropertyValue('--tx').trim()
    setTinta(tx ? `hsl(${tx})` : '#BFE9FF')
  }, [vuelta])

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    fetch('/presentacion.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && Array.isArray(d.turnos)) setDatos(d as DatosPresentacion) })
      .catch(() => {})
  }, [])

  // Los dibujos de los jefes se bajan apenas abre la presentación (las cartas
  // aparecen minutos después): así ninguna carta sale en blanco.
  useEffect(() => { void precargarJefes(BOSSES.map((b) => b.id)) }, [])

  const pasar = useCallback((paso: number) => {
    const n = (actual.current + paso + escenas.length) % escenas.length
    // Dio la vuelta: cambia el tema antes de que se arme la primera escena.
    if (n === 0 && actual.current !== 0) {
      setVuelta((v) => {
        document.documentElement.setAttribute('data-theme', (v + 1) % 2 === 0 ? 'dark' : 'light')
        return v + 1
      })
    }
    actual.current = n
    setI(n)
  }, [escenas.length])

  // Avanza sola. Un poco antes, "alguien" hace clic en el escritorio: los
  // mismos píxeles y ondas que un clic de verdad en la landing (WallpaperFX).
  useEffect(() => {
    const total = duracion(escena)
    // Los clics solos, solo en la escena del principio (el título que se desarma).
    const timers = escena.tipo === 'titulo' ? CLICS_ANTES.map((antes) => setTimeout(() => clicSolo(areaRef.current), total - antes)) : []
    timers.push(setTimeout(() => pasar(1), total))
    return () => timers.forEach(clearTimeout)
  }, [escena, i, pasar])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); pasar(1) }
      if (e.key === 'ArrowLeft') pasar(-1)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [pasar])

  return (
    <div
      className="flex flex-col"
      style={{ minHeight: '100dvh', color: 'hsl(var(--tx))', background: 'hsl(var(--bg))', overflow: 'hidden', position: 'relative' }}
    >
      {tinta && (
        <div aria-hidden className="pres-fondo">
          <div className={`pres-fondo-cara${reduced ? '' : ' animate-boss-idle'}`}>
            <ArchitectCanvas mode="ascii" color={tinta} bg="transparent" animate={!reduced} label="" />
          </div>
        </div>
      )}

      <header className="relative flex items-center gap-2" style={{ zIndex: 1, height: 36, flexShrink: 0, padding: '0 14px', background: 'hsl(var(--surface))', borderBottom: '2px solid hsl(var(--tx))' }}>
        <PixelBitmap rows={CHEST_CLOSED} scale={1.5} ink="currentColor" />
        <span style={{ fontFamily: jersey, fontSize: 20, letterSpacing: '0.08em', lineHeight: 1 }}>PYCRAFT OS</span>
      </header>

      <main
        ref={areaRef}
        className="relative flex flex-1 flex-col items-center justify-center text-center"
        style={{ zIndex: 1, padding: '24px 16px', cursor: 'pointer' }}
        onClick={() => pasar(1)}
        aria-live="polite"
      >
        <WallpaperFX areaRef={areaRef} titleSelector=".wallpaper-title" mudo />
        <div className="relative" style={{ zIndex: 1 }}>
          <EscenaVista key={i} escena={escena} reduced={reduced} paradas={paradas} />
        </div>
      </main>

      {/* La puerta de los alumnos: su mazo, para jugar en la web o bajarlo en .py. */}
      <Link href="/presentacion/mi-mazo" className="sys-tool sys-tool--solid pres-mimazo">
        <PixelBitmap rows={ICON_SWORDS} scale={1.5} ink="currentColor" /> Jugar con mi mazo
      </Link>

      <nav className="relative flex justify-center gap-1" style={{ zIndex: 1, padding: '0 16px 18px' }} aria-label="Escenas">
        {escenas.map((_, n) => (
          <button
            key={n} type="button" aria-label={`Escena ${n + 1}`} aria-current={n === i ? 'step' : undefined}
            onClick={() => setI(n)}
            style={{ width: 28, height: 10, border: '2px solid hsl(var(--tx))', background: n === i ? 'hsl(var(--tx))' : 'hsl(var(--bg))', padding: 0, cursor: 'pointer' }}
          />
        ))}
      </nav>
    </div>
  )
}

/** Un clic de mentira en un punto al azar del escritorio (lejos de los bordes). */
function clicSolo(area: HTMLElement | null) {
  if (!area) return
  const r = area.getBoundingClientRect()
  const x = r.left + r.width * (0.2 + Math.random() * 0.6)
  const y = r.top + r.height * (0.25 + Math.random() * 0.5)
  area.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, button: 0, bubbles: true }))
}

/** Texto que se escribe solo, letra por letra (entero con movimiento reducido). */
function useTipeo(total: number, reduced: boolean, demora = 0) {
  const [n, setN] = useState(reduced ? total : 0)
  useEffect(() => {
    if (reduced) { setN(total); return }
    let id: ReturnType<typeof setInterval> | undefined
    const arranque = setTimeout(() => {
      id = setInterval(() => setN((k) => { if (k >= total) { clearInterval(id); return k } return k + 1 }), MS_LETRA)
    }, demora)
    return () => { clearTimeout(arranque); if (id) clearInterval(id) }
  }, [total, reduced, demora])
  return n
}

function Tipeado({ texto, reduced, demora = 0, style }: { texto: string; reduced: boolean; demora?: number; style?: React.CSSProperties }) {
  const n = useTipeo(texto.length, reduced, demora)
  return (
    <span style={style}>
      <span aria-hidden>{texto.slice(0, n)}</span>
      <span aria-hidden style={{ visibility: 'hidden' }}>{texto.slice(n)}</span>
      <span className="sr-only">{texto}</span>
    </span>
  )
}

const arribaStyle: React.CSSProperties = {
  fontFamily: 'var(--font-text), monospace', fontSize: 'clamp(0.9rem, 2.2vw, 1.3rem)', letterSpacing: '0.2em',
  textTransform: 'uppercase', color: 'hsl(var(--tx2))', display: 'block', marginBottom: 'clamp(14px, 3vh, 28px)',
}

function Ascii({ texto, escala }: { texto: string; escala: string }) {
  return (
    <pre aria-hidden className="pres-ascii" style={{ fontSize: escala }}>{texto}</pre>
  )
}

function EscenaVista({ escena, reduced, paradas }: { escena: Escena; reduced: boolean; paradas: Tema[] }) {
  if (escena.tipo === 'cubos') return <EscenaCubos escena={escena} reduced={reduced} />
  if (escena.tipo === 'mapa') return <div className="w-full flex justify-center"><MapaCofres total={escena.total} cofres={escena.cofres} jefes={escena.jefes} reduced={reduced} /></div>
  if (escena.tipo === 'secretos') return <div className="w-full flex justify-center"><JefesSecretos jefes={escena.jefes} reduced={reduced} /></div>
  if (escena.tipo === 'despedida') return <Despedida reduced={reduced} />
  if (escena.tipo === 'blandas') return <div className="w-full flex justify-center"><HabilidadesBlandas pregunta={escena.pregunta} habilidades={escena.habilidades} reduced={reduced} /></div>
  if (escena.tipo === 'jefes') return <div className="w-full flex justify-center"><CartasJefes jefes={escena.jefes} reduced={reduced} /></div>
  if (escena.tipo === 'turno') return <div className="w-full flex justify-center"><TerminalTurno turno={escena.turno} filas={escena.filas} reduced={reduced} /></div>
  if (escena.tipo === 'aprendieron') {
    return (
      <div className="pres-escena flex flex-col items-center">
        <h2 className="wallpaper-title" style={{ fontSize: 'clamp(2.4rem, 7.5vw, 5.2rem)', lineHeight: 0.95, letterSpacing: '0.02em', margin: '0 0 clamp(6px, 2vh, 18px)', filter: 'drop-shadow(4px 4px 0 hsl(var(--tx) / 0.16))' }}>
          <span className="title-build inline-block"><span data-px="band" style={banded}>{escena.titulo}</span></span>
        </h2>
        <CilindroTemas temas={escena.temas} paradas={paradas} reduced={reduced} />
      </div>
    )
  }
  if (escena.tipo === 'titulo') {
    return (
      <div className="pres-escena">
        {/* Como el título de la landing: Jersey con las bandas de color; data-px para que WallpaperFX lo desarme. */}
        <h1 className="wallpaper-title" style={{ fontSize: 'clamp(4rem, 15vw, 10rem)', lineHeight: 0.9, letterSpacing: '0.02em', margin: 0, filter: 'drop-shadow(4px 4px 0 hsl(var(--tx) / 0.16))' }}>
          <span className="title-build inline-block"><span data-px="band" style={banded}>PYCRAFT</span></span>
          <LogoEducar className="pres-logo title-build" />
        </h1>
      </div>
    )
  }
  if (escena.tipo === 'numero') {
    return (
      <div className="pres-escena">
        <span style={arribaStyle}>{escena.arriba}</span>
        <span className="sr-only">{escena.numero}</span>
        <Ascii texto={letrasGrandes(String(escena.numero))} escala="clamp(10px, 2.6vw, 30px)" />
        <span style={{ display: 'block', fontFamily: jersey, fontSize: 'clamp(2rem, 6vw, 4.4rem)', lineHeight: 1, marginTop: 'clamp(12px, 3vh, 28px)' }}>{escena.abajo}</span>
        {escena.detalle && (
          <Tipeado texto={escena.detalle} reduced={reduced} demora={600}
            style={{ display: 'block', fontSize: 'clamp(1rem, 2.4vw, 1.5rem)', color: 'hsl(var(--tx2))', marginTop: 12, textWrap: 'balance' }} />
        )}
      </div>
    )
  }
  // Las líneas arrancan una después de la otra.
  let demora = 200
  return (
    <div className="pres-escena" style={{ maxWidth: 980 }}>
      <span style={arribaStyle}>{escena.arriba}</span>
      {escena.lineas.map((l, n) => {
        const d = demora
        demora += l.length * MS_LETRA + 250
        const grande = escena.lineas.length <= 2 && n === 0
        return (
          <Tipeado key={n} texto={l} reduced={reduced} demora={d}
            style={{
              display: 'block', textWrap: 'balance', lineHeight: 1.15,
              fontFamily: grande ? jersey : 'var(--font-text), monospace',
              fontSize: grande ? 'clamp(2.2rem, 6.5vw, 5rem)' : 'clamp(1.05rem, 2.6vw, 1.75rem)',
              marginTop: n === 0 ? 0 : 'clamp(8px, 1.6vh, 16px)',
            }} />
        )
      })}
    </div>
  )
}

function EscenaCubos({ escena, reduced }: { escena: Extract<Escena, { tipo: 'cubos' }>; reduced: boolean }) {
  // La frase de abajo aparece cuando la 2.ª ola terminó de escribir la fecha.
  const [lista, setLista] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLista(true), respuestaLista())
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="pres-escena flex flex-col items-center">
      <CubosOla pregunta={escena.pregunta} respuesta={escena.respuesta} reduced={reduced} />
      {escena.detalle && (
        <p className={lista ? 'pres-aparece' : undefined} style={{ opacity: lista ? undefined : 0, fontSize: 'clamp(1rem, 2.4vw, 1.5rem)', color: 'hsl(var(--tx2))', margin: 'clamp(10px, 2.4vh, 22px) 0 0', textWrap: 'balance' }}>
          {escena.detalle}
        </p>
      )}
    </div>
  )
}
