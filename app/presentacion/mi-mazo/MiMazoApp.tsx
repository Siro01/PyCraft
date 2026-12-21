'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import Win from '@/components/ui/Win'
import FinaleFlow from '@/components/game/architect/FinaleFlow'
import ArenaCartas from '@/components/game/area/ArenaCartas'
import CartaPixel from '@/components/game/area/CartaPixel'
import ArquitectoCartas, { FondoArquitecto } from '@/components/game/arquitecto/ArquitectoCartas'
import { PixelBitmap, ICON_ARROW_DOWN, ICON_SWORDS } from '@/components/game/architect/desktop/PixelBitmap'
import { getBossById } from '@/lib/game/bosses'
import { mazoPublicado } from '@/lib/game/cartas/arquitecto'
import { MAZOS_CPU, mazoCpu, type MazoCpu } from '@/lib/game/cartas/cpu'
import type { MiMazo } from '@/lib/game/cartas/mi-mazo'
import { cargarMiMazo, descargarPy, entrar, salir } from '@/lib/game/cartas/mi-mazo-cliente'
import { sfx } from '@/lib/game/architect/sound'

// ─── Mi mazo ────────────────────────────────────────────────────────────────
// 1. Entrar con usuario y contraseña (acá mismo).  2. Sus 6 cartas y dos
// caminos: jugar en la web o bajar el juego en un .py.  3. La pelea: el
// Arquitecto entero, o un duelo corto con un rival de práctica.
// No guarda nada en la cuenta.

interface Sesion { usuario: string; mazo: MiMazo }
type Estado = { id: 'cargando' } | { id: 'entrar' } | { id: 'error' } | { id: 'listo'; sesion: Sesion }
type Pantalla = { id: 'mazo' } | { id: 'arquitecto'; n: number } | { id: 'final' } | { id: 'practica'; rival: MazoCpu['id']; seed: number }

const boss = getBossById('el-arquitecto')!

export default function MiMazoApp({ prueba }: { prueba?: Sesion }) {
  const [estado, setEstado] = useState<Estado>(prueba ? { id: 'listo', sesion: prueba } : { id: 'cargando' })
  const [pantalla, setPantalla] = useState<Pantalla>({ id: 'mazo' })

  const cargar = useCallback(() => {
    setEstado({ id: 'cargando' })
    cargarMiMazo()
      .then((s) => setEstado(s ? { id: 'listo', sesion: s } : { id: 'entrar' }))
      .catch(() => setEstado({ id: 'error' }))
  }, [])
  useEffect(() => { if (!prueba) cargar() }, [prueba, cargar])

  const alArquitecto = () => setPantalla({ id: 'arquitecto', n: Date.now() })
  const alMazo = () => { sfx.close(); setPantalla({ id: 'mazo' }) }

  if (estado.id === 'listo' && pantalla.id === 'final') {
    return <FinaleFlow libre={{ onOtraVez: alArquitecto, onOtroMazo: () => setPantalla({ id: 'mazo' }) }} />
  }

  const enPelea = estado.id === 'listo' && pantalla.id !== 'mazo'
  return (
    <div className="desk-theme" style={{ minHeight: '100dvh', background: 'hsl(var(--bg))', color: 'hsl(var(--tx))' }}>
      <main className="relative mx-auto w-full" style={{ maxWidth: 1240, padding: 'clamp(16px, 4vh, 40px) 16px 40px' }}>
        {estado.id === 'listo' && pantalla.id === 'arquitecto' ? (
          <ArquitectoCartas key={pantalla.n} boss={boss} initialHp={boss.hpMax} initialDefeated={false} foto={estado.sesion.mazo.foto}
            golpe1Hecho={false} sandbox fondo salida={{ label: 'mi mazo', onClick: alMazo }} onVictoria={() => setPantalla({ id: 'final' })} />
        ) : estado.id === 'listo' && pantalla.id === 'practica' ? (
          <Practica mazo={estado.sesion.mazo} rival={pantalla.rival} seed={pantalla.seed}
            onRevancha={() => setPantalla({ ...pantalla, seed: Date.now() })} onVolver={alMazo} />
        ) : null}

        {!enPelea && (
          <>
            <FondoArquitecto integridad={1} vivo golpe={false} />
            <div className="relative mimazo" style={{ zIndex: 1 }}>
              <nav className="mimazo-nav">
                <Link href="/presentacion" className="arena-link">← presentación</Link>
                {estado.id === 'listo' && !prueba && (
                  <button type="button" className="arena-link" onClick={() => { void salir().finally(() => window.location.reload()) }}>salir de {estado.sesion.usuario || 'mi cuenta'}</button>
                )}
              </nav>
              {estado.id === 'entrar' && <Entrar />}
              {estado.id === 'cargando' && <Win active title="MI_MAZO.EXE" bodyStyle={{ padding: 24 }}><p role="status" className="mimazo-texto">Buscando tu mazo…</p></Win>}
              {estado.id === 'error' && (
                <Win active title="MI_MAZO.EXE" bodyStyle={{ padding: 24 }}>
                  <p role="alert" className="mimazo-texto" style={{ marginBottom: 16 }}>No pudimos traer tu mazo. Fijate si tenés internet.</p>
                  <button type="button" className="sys-tool sys-tool--solid mimazo-boton" onClick={cargar}>Probar de nuevo</button>
                </Win>
              )}
              {estado.id === 'listo' && (
                <Mazo mazo={estado.sesion.mazo} onArquitecto={() => { sfx.confirm(); alArquitecto() }}
                  onPractica={(rival) => { sfx.click(); setPantalla({ id: 'practica', rival, seed: Date.now() }) }} />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function Entrar() {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [ver, setVer] = useState(false)
  const [error, setError] = useState('')
  const [entrando, setEntrando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (entrando) return
    setError('')
    setEntrando(true)
    const falla = await entrar(usuario, clave)
    // Carga completa (como en /login): el progreso de este navegador se arma
    // de nuevo para la cuenta que acaba de entrar y no se mezcla con otra.
    if (!falla) { window.location.reload(); return }
    setError(falla)
    setEntrando(false)
  }

  return (
    <Win active title="MI_MAZO.EXE" className="win-pop" style={{ maxWidth: 440, margin: '0 auto' }} bodyStyle={{ padding: '24px 22px 26px' }}>
      <h1 className="mimazo-titulo">Tu mazo te espera</h1>
      <p className="mimazo-texto" style={{ margin: '8px 0 20px' }}>Entrá con el mismo usuario y contraseña del taller.</p>
      <form onSubmit={enviar} className="flex flex-col" style={{ gap: 16 }}>
        <label className="flex flex-col" style={{ gap: 6 }}>
          <span className="label-mono">Usuario</span>
          <input className="input mimazo-input" value={usuario} onChange={(e) => setUsuario(e.target.value)} required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </label>
        <div className="flex flex-col" style={{ gap: 6 }}>
          <label className="label-mono" htmlFor="mimazo-clave">Contraseña</label>
          <div className="flex" style={{ gap: 8 }}>
            <input id="mimazo-clave" className="input mimazo-input" style={{ flex: 1, minWidth: 0 }} type={ver ? 'text' : 'password'} value={clave} onChange={(e) => setClave(e.target.value)} required autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <button type="button" className="sys-tool" aria-pressed={ver} aria-label={ver ? 'Ocultar la contraseña' : 'Ver la contraseña'} onClick={() => setVer((v) => !v)}>{ver ? 'ocultar' : 'ver'}</button>
          </div>
        </div>
        {error && <p role="alert" className="mimazo-aviso">{error}</p>}
        <button type="submit" className="sys-tool sys-tool--solid mimazo-boton" disabled={entrando}>{entrando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </Win>
  )
}

function Mazo({ mazo, onArquitecto, onPractica }: { mazo: MiMazo; onArquitecto: () => void; onPractica: (r: MazoCpu['id']) => void }) {
  const { foto, origen } = mazo
  const [bajada, setBajada] = useState<{ estado: 'nada' | 'bajando' | 'error' } | { estado: 'lista'; archivo: string }>({ estado: 'nada' })
  // En el celular, tres por fila: así los botones se ven sin bajar.
  const [ancho, setAncho] = useState(132)
  useEffect(() => { if (window.innerWidth < 480) setAncho(Math.min(110, Math.floor((window.innerWidth - 92) / 3))) }, [])

  const bajar = async () => {
    if (bajada.estado === 'bajando') return
    sfx.confirm()
    setBajada({ estado: 'bajando' })
    try {
      setBajada({ estado: 'lista', archivo: await descargarPy(foto) })
    } catch (e) {
      console.error('[mi-mazo] descargar', e)
      setBajada({ estado: 'error' })
    }
  }

  return (
    <Win active title="MI_MAZO.EXE" className="win-pop" bodyStyle={{ padding: 'clamp(18px, 3vw, 30px)' }}>
      <header className="text-center" style={{ marginBottom: 20 }}>
        <h1 className="mimazo-titulo mimazo-titulo--mazo">{foto.titulo || 'Mi mazo'}</h1>
        {origen === 'publicado'
          ? foto.lema && <p className="mimazo-texto" style={{ marginTop: 6 }}>{foto.lema}</p>
          : <p className="mimazo-texto" style={{ marginTop: 6 }}>{origen === 'prestado' ? 'No encontramos cartas tuyas: te prestamos estas para jugar.' : 'Acomodamos tu mazo para que pueda pelear.'}</p>}
      </header>

      <ul className="mimazo-cartas" style={{ gridTemplateColumns: `repeat(auto-fit, ${ancho}px)` }} aria-label="Tus cartas">
        {foto.filas.map((f, i) => (
          <li key={i} className="mimazo-carta" style={{ animationDelay: `${i * 70}ms` }}>
            <CartaPixel fila={f} arte={foto.disenos.frente[String(f.id)] ?? null} ancho={ancho} />
          </li>
        ))}
      </ul>

      <div className="mimazo-caminos">
        <section>
          <button type="button" className="sys-tool sys-tool--solid mimazo-boton mimazo-boton--grande" onClick={onArquitecto}>
            <PixelBitmap rows={ICON_SWORDS} scale={2} ink="currentColor" /> Pelear con el Arquitecto
          </button>
          <div className="mimazo-rivales" role="group" aria-label="Practicar">
            <span className="mimazo-texto">Practicar con</span>
            {MAZOS_CPU.map((m) => <button key={m.id} type="button" className="sys-tool" onClick={() => onPractica(m.id)}>{m.titulo}</button>)}
          </div>
        </section>
        <section>
          <button type="button" className="sys-tool mimazo-boton mimazo-boton--grande" onClick={bajar} disabled={bajada.estado === 'bajando'}>
            <PixelBitmap rows={ICON_ARROW_DOWN} scale={2} ink="currentColor" /> {bajada.estado === 'bajando' ? 'Armando tu juego…' : 'Bajar mi juego .py'}
          </button>
          <p className="mimazo-texto" role="status">
            {bajada.estado === 'lista' ? <>Listo: <b>{bajada.archivo}</b>. En la compu, doble clic y a jugar.</>
              : bajada.estado === 'error' ? 'No se pudo bajar. Probá de nuevo.'
                : <>Para la compu, sin internet. Necesita <a href="https://www.python.org/downloads/" target="_blank" rel="noopener noreferrer">Python</a>.</>}
          </p>
        </section>
      </div>
    </Win>
  )
}

function Practica({ mazo, rival, seed, onRevancha, onVolver }: { mazo: MiMazo; rival: MazoCpu['id']; seed: number; onRevancha: () => void; onVolver: () => void }) {
  const { foto } = mazo
  const m = mazoCpu(rival)
  return (
    <>
      <button type="button" className="arena-link" onClick={onVolver}>← mi mazo</button>
      <ArenaCartas key={seed} seed={seed}
        a={{ nombre: 'Vos', titulo: foto.titulo || 'Tu mazo', cartas: mazoPublicado(foto) ?? [], arte: foto.disenos.frente, reverso: foto.disenos.reverso, volteo: foto.disenos.volteo, control: { tipo: 'humano' }, gritos: foto.gritos }}
        b={{ nombre: m.titulo, titulo: m.lema, cartas: m.cartas, arte: m.arte, reverso: null, volteo: { estilo: 'giro', chispa: null, velocidad: 'normal' }, control: { tipo: 'cpu', estrategia: m.estrategia } }}
        onRevancha={onRevancha}
        acciones={<button type="button" className="sys-tool" onClick={onVolver}>Mi mazo</button>} />
    </>
  )
}
