'use client'

import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react'
import Win from '@/components/ui/Win'
import ZoomControl from '@/components/game/ZoomControl'
import BossTopicIcon from '@/components/game/map/BossTopicIcon'
import { sfx } from '@/lib/game/architect/sound'
import { BOSSES, getBossById } from '@/lib/game/bosses'
import { getPlanClase, PLAN_CLASES, PLAN_DURACION, PLAN_INTENSIVO, type PlanClase, type PlanEjercicio, type PlanIntensivo, type PlanLang, type PlanTema } from '@/lib/game/planificacion'
import { MEJORA, type MejoraId } from '@/lib/game/cartas/mejoras'
import { AVISOS_CARTAS, CALENDARIO_CARTAS, CLASES_CARTAS, DIAS_TURNO, MI_REINO_EXPLICADO, PASOS_CARTAS, completar, diaCorto, type PasoCartas } from '@/lib/game/cartas/paso-a-paso'
import { getTextZoom, setTextZoom, TEXT_ZOOM_DEFAULT } from '@/lib/storage/local-store'

// El libro de Planificación del docente: página 0 es el índice, después una
// página por clase. Mismo lenguaje que la Escuelita de Rodolfo — franja de
// arriba con dónde estás, renglones de cuaderno a la izquierda, el trabajo a
// la derecha — pero sin Rodolfo: lo lee el docente.
//
// Dos ritmos: "2 clases por jefe" (28 clases, Junior y Trainee) e
// "1 jefe por clase" (14 clases, solo Junior: 4 ejercicios y a pelear). El
// ritmo elegido se recuerda en este navegador y viaja en la URL.

export interface AtaqueInfo { title: string; tier: 'junior' | 'trainee' | 'senior' }

export type Ritmo = 'normal' | 'intensivo'

interface Props {
  initialPage: number
  /** Abre en "Las cartas, paso a paso": 0 = resumen (`?cartas=1`), 1… = cada clase (`?cartas=2`…). */
  initialCartas?: number | null
  /** Ritmo pedido por la URL; sin él, el último que usó el docente. */
  initialRitmo?: Ritmo
  ataques: Record<string, AtaqueInfo>
}

const RITMO_KEY = 'pysql:plan-ritmo'
const lastPage = (r: Ritmo) => (r === 'intensivo' ? PLAN_INTENSIVO.length : PLAN_CLASES.length)

const ACTOS = [
  { roman: 'Acto I', title: 'Python', type: 'python' },
  { roman: 'Acto II', title: 'SQLite', type: 'sql' },
  { roman: 'Acto III', title: 'Integración', type: 'mixed' },
  { roman: 'Acto IV', title: 'El Arquitecto', type: 'final' },
] as const

/** Las dos clases de cada jefe, en orden. */
const SEMANAS = BOSSES.map((boss) => ({ boss, clases: PLAN_CLASES.filter((c) => c.bossId === boss.id) }))

/** Páginas de "Las cartas": el resumen y una por clase. */
const ULTIMA_CARTAS = CLASES_CARTAS.length

function setUrl(ritmo: Ritmo, page: number, cartas: number | null = null) {
  const url = new URL(window.location.href)
  url.searchParams.delete('clase')
  url.searchParams.delete('jefe')
  url.searchParams.delete('cartas')
  if (ritmo === 'intensivo') url.searchParams.set('ritmo', 'intensivo')
  else url.searchParams.delete('ritmo')
  if (cartas !== null) url.searchParams.set('cartas', String(cartas + 1))
  else if (page > 0) url.searchParams.set(ritmo === 'intensivo' ? 'jefe' : 'clase', String(page))
  window.history.replaceState(null, '', url)
}

/** La primera página del Arquitecto en cada ritmo: ahí sigue "Las cartas, paso a paso". */
function paginaArquitecto(ritmo: Ritmo): number {
  if (ritmo === 'intensivo') return PLAN_INTENSIVO.findIndex((p) => p.bossId === 'el-arquitecto') + 1
  return PLAN_CLASES.find((c) => c.bossId === 'el-arquitecto')?.numero ?? 0
}

/** La misma parte del libro en el otro ritmo: clase → su jefe, jefe → su primera clase. */
function equivalentPage(from: Ritmo, page: number): number {
  if (page === 0) return 0
  if (from === 'normal') return getBossById(PLAN_CLASES[page - 1].bossId)?.classNumber ?? 0
  return PLAN_CLASES.find((c) => c.bossId === PLAN_INTENSIVO[page - 1].bossId)?.numero ?? 0
}

export default function PlanBook({ initialPage, initialCartas = null, initialRitmo, ataques }: Props) {
  const [ritmo, setRitmo] = useState<Ritmo>(initialRitmo ?? 'normal')
  const [page, setPage] = useState(initialPage)
  // null = el libro de clases; 0 = resumen de las cartas; 1… = cada clase del proyecto.
  const [cartas, setCartas] = useState<number | null>(initialCartas === null ? null : Math.min(ULTIMA_CARTAS, Math.max(0, initialCartas)))
  const [zoom, setZoom] = useState(TEXT_ZOOM_DEFAULT)
  const last = lastPage(ritmo)

  useEffect(() => {
    setZoom(getTextZoom())
    // Sin ritmo en la URL, vuelve el que el docente dejó elegido.
    if (initialRitmo) return
    let saved: string | null = null
    try { saved = localStorage.getItem(RITMO_KEY) } catch { /* sin almacenamiento */ }
    if (saved === 'intensivo' && initialPage === 0) {
      setRitmo('intensivo')
      setUrl('intensivo', 0, initialCartas)
    }
  }, [initialRitmo, initialPage, initialCartas])

  const go = useCallback((next: number) => {
    const p = Math.min(last, Math.max(0, next))
    if (p === page && cartas === null) return
    sfx.pageFlip()
    setCartas(null)
    setPage(p)
    setUrl(ritmo, p)
    window.scrollTo({ top: 0 })
  }, [page, last, ritmo, cartas])

  const openCartas = useCallback((n = 0) => {
    sfx.pageFlip()
    setCartas(Math.min(ULTIMA_CARTAS, Math.max(0, n)))
    setPage(0)
    setUrl(ritmo, 0, Math.min(ULTIMA_CARTAS, Math.max(0, n)))
    window.scrollTo({ top: 0 })
  }, [ritmo])

  const changeRitmo = (next: Ritmo) => {
    if (next === ritmo) return
    sfx.click()
    const p = cartas !== null ? 0 : equivalentPage(ritmo, page)
    setRitmo(next)
    setPage(p)
    setUrl(next, p, cartas)
    try { localStorage.setItem(RITMO_KEY, next) } catch { /* sin almacenamiento */ }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (cartas !== null) {
        if (e.key === 'Home') go(0)
        else if (e.key === 'ArrowLeft') { if (cartas === 0) go(0); else openCartas(cartas - 1) }
        else if (e.key === 'ArrowRight') { if (cartas === ULTIMA_CARTAS) go(paginaArquitecto(ritmo)); else openCartas(cartas + 1) }
        return
      }
      if (e.key === 'ArrowRight') go(page + 1)
      else if (e.key === 'ArrowLeft') go(page - 1)
      else if (e.key === 'Home') go(0)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, openCartas, page, cartas, ritmo])

  const handleZoom = (z: number) => { setZoom(z); setTextZoom(z) }

  let content: ReactNode
  if (cartas !== null) {
    content = cartas === 0
      ? <CartasResumen go={go} abrir={openCartas} />
      : <CartasClase n={cartas} ritmo={ritmo} go={go} abrir={openCartas} />
  } else if (ritmo === 'intensivo') {
    const plan = page > 0 ? PLAN_INTENSIVO[page - 1] : null
    content = plan ? <JefePage plan={plan} n={page} ataques={ataques} go={go} openCartas={openCartas} /> : <IndiceIntensivo go={go} openCartas={openCartas} />
  } else {
    const clase = page > 0 ? PLAN_CLASES[page - 1] : null
    content = clase ? <ClasePage clase={clase} ataques={ataques} go={go} openCartas={openCartas} /> : <Indice go={go} openCartas={openCartas} />
  }

  return (
    <Win
      title="PLANIFICACION.EXE"
      active
      right={
        <span className="plan-bar">
          <RitmoSwitch ritmo={ritmo} onChange={changeRitmo} />
          <span className="plan-zoom"><ZoomControl zoom={zoom} onChange={handleZoom} /></span>
        </span>
      }
      bodyStyle={{ padding: 0 }}
    >
      <div key={ritmo} style={{ zoom }}>{content}</div>
    </Win>
  )
}

/** Selector de ritmo: siempre a mano en la barra de la ventana. */
function RitmoSwitch({ ritmo, onChange }: { ritmo: Ritmo; onChange: (r: Ritmo) => void }) {
  return (
    <span className="plan-ritmo" role="group" aria-label="Ritmo del taller">
      <button type="button" aria-pressed={ritmo === 'normal'} aria-label="2 clases por jefe" onClick={() => onChange('normal')}>
        <span className="plan-ritmo-long">2 clases por jefe</span><span className="plan-ritmo-short" aria-hidden>2 por jefe</span>
      </button>
      <button type="button" aria-pressed={ritmo === 'intensivo'} aria-label="1 jefe por clase" onClick={() => onChange('intensivo')}>
        <span className="plan-ritmo-long">1 jefe por clase</span><span className="plan-ritmo-short" aria-hidden>1 por clase</span>
      </button>
    </span>
  )
}

// ─── Índice ──────────────────────────────────────────────────────────────────

function Indice({ go, openCartas }: { go: (p: number) => void; openCartas: () => void }) {
  return (
    <>
      <div className="plan-top">
        <div className="plan-where">
          <h1 className="plan-where-title">Planificación</h1>
          <span className="plan-where-meta">14 semanas · 28 clases · Junior y Trainee</span>
        </div>
        <div className="plan-legend">
          <span><b>Día 1</b> {PLAN_DURACION[1]} de práctica</span>
          <span><b>Día 2</b> {PLAN_DURACION[2]} de práctica y después el jefe</span>
        </div>
      </div>

      <div className="plan-index repaso-wipe">
        {ACTOS.map((acto) => (
          <Fragment key={acto.type}>
          {acto.type === 'final' && <CartasEntrada onOpen={openCartas} />}
          <section aria-label={`${acto.roman} · ${acto.title}`}>
            <h2 className="plan-index-act"><span>{acto.roman}</span> {acto.title}</h2>
            <ol className="plan-index-rows">
              {SEMANAS.filter((s) => s.boss.type === acto.type).map(({ boss, clases }) => (
                <li key={boss.id} className="plan-index-row">
                  <div className="plan-index-week">Semana {clases[0]?.semana}</div>
                  <div className="plan-index-boss">
                    <span className="plan-icon"><BossTopicIcon bossId={boss.id} size={14} color="hsl(var(--tx))" /></span>
                    <span>
                      <span className="plan-index-boss-name">{boss.name}</span>
                      <span className="plan-index-boss-topic">{boss.topic}</span>
                    </span>
                  </div>
                  {clases.map((c) => (
                    <button key={c.numero} type="button" className="plan-index-day" onClick={() => go(c.numero)} onMouseEnter={() => sfx.hover()}>
                      <span className="plan-index-day-head">
                        <span>Día {c.dia} · {PLAN_DURACION[c.dia]}</span>
                        <span className="tabular">pág. {c.numero}</span>
                      </span>
                      <span className="plan-index-day-temas">
                        {c.temas.map((t) => <span key={t.titulo}>{t.titulo}</span>)}
                        {c.dia === 2 && <span className="plan-index-day-fight">→ jefe</span>}
                      </span>
                    </button>
                  ))}
                </li>
              ))}
            </ol>
          </section>
          {acto.type === 'final' && <DespedidaEntrada />}
          </Fragment>
        ))}
      </div>
    </>
  )
}

// ─── Página de una clase ─────────────────────────────────────────────────────

function ClasePage({ clase, ataques, go, openCartas }: { clase: PlanClase; ataques: Record<string, AtaqueInfo>; go: (p: number) => void; openCartas: () => void }) {
  const boss = getBossById(clase.bossId)!
  const n = clase.numero
  const conCartas = n === paginaArquitecto('normal')

  return (
    <>
      <div className="plan-top">
        <div className="plan-where">
          <h1 className="plan-where-title">Clase {n}</h1>
          <span className="plan-where-meta">
            Semana {clase.semana} · Día {clase.dia} · {PLAN_DURACION[clase.dia]} {clase.dia === 1 ? 'de práctica' : 'de práctica y después el jefe'}
          </span>
        </div>
        <div className="plan-boss">
          <span>Aplica a</span>
          <span className="plan-icon"><BossTopicIcon bossId={boss.id} size={14} color="hsl(var(--tx))" /></span>
          <strong>{boss.name}</strong>
          <span>· Jefe {boss.classNumber}</span>
          {conCartas && <BotonCartas onOpen={openCartas} />}
        </div>
      </div>

      <div className="plan-body">
        <Rail current={n} go={go} />

        <div key={n} className="plan-page repaso-wipe">
          {clase.temas.map((tema) => <TemaBlock key={tema.titulo} tema={tema} lang={clase.lang} ataques={ataques} />)}

          {clase.extra && (
            <Exercise
              ej={clase.extra}
              lang={clase.lang}
              kind="desafio"
              className="plan-note"
              head={<><span className="plan-note-label">Extra</span><span className="plan-v-sub">para el que termina antes</span></>}
            />
          )}

          {clase.dia === 2 && (
            <div className="plan-fight">
              <span className="plan-icon plan-icon--inv"><BossTopicIcon bossId={boss.id} size={14} color="hsl(var(--tx))" /></span>
              Después, a pelear contra {boss.name}
            </div>
          )}

          <nav className="plan-nav" aria-label="Páginas">
            <button type="button" className="repaso-ghost-btn" onClick={() => go(n - 1)}>
              ‹ {n === 1 ? 'Índice' : `Clase ${n - 1}`}
            </button>
            <button type="button" className="plan-tool plan-nav-index" onClick={() => go(0)}>Índice · {n} / {PLAN_CLASES.length}</button>
            <button type="button" className="repaso-ghost-btn" onClick={() => go(n + 1)} disabled={n === PLAN_CLASES.length} style={{ opacity: n === PLAN_CLASES.length ? 0.35 : 1 }}>
              Clase {Math.min(PLAN_CLASES.length, n + 1)} ›
            </button>
          </nav>
        </div>
      </div>
    </>
  )
}

/** Índice compacto: una fila por semana, un casillero por día. */
function Rail({ current, go }: { current: number; go: (p: number) => void }) {
  return (
    <nav className="plan-rail" aria-label="Índice">
      <div className="plan-rail-inner">
        <button type="button" className="plan-tool plan-rail-home" onClick={() => go(0)}>‹ Índice</button>
        {ACTOS.map((acto) => (
          <div key={acto.type} className="plan-rail-act">
            <span className="plan-rail-act-name">{acto.roman}</span>
            {SEMANAS.filter((s) => s.boss.type === acto.type).map(({ boss, clases }) => (
              <div key={boss.id} className="plan-rail-week">
                <span className="plan-rail-name" title={boss.name}>{boss.name}</span>
                <span className="plan-rail-days">
                  {clases.map((c) => (
                    <button
                      key={c.numero}
                      type="button"
                      className="plan-day"
                      aria-current={c.numero === current ? 'page' : undefined}
                      aria-label={`Clase ${c.numero}: ${boss.name}, día ${c.dia}`}
                      title={`Clase ${c.numero} · Día ${c.dia}`}
                      onClick={() => go(c.numero)}
                    >
                      {c.dia}
                    </button>
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </nav>
  )
}

// ─── Las cartas, paso a paso (antes del Arquitecto) ──────────────────────────

/** Fila del índice, justo antes del Acto IV. */
function CartasEntrada({ onOpen }: { onOpen: (n?: number) => void }) {
  return (
    <section aria-label="Las cartas, paso a paso">
      <h2 className="plan-index-act"><span>Antes del Arquitecto</span> Las cartas</h2>
      <ol className="plan-index-rows">
        <li>
          <button type="button" className="plan-index-jefe" onClick={() => onOpen(0)} onMouseEnter={() => sfx.hover()}>
            <span className="plan-index-week">Del 1/12 a la muestra</span>
            <span className="plan-index-boss">
              <span>
                <span className="plan-index-boss-name">Paso a paso</span>
                <span className="plan-index-boss-topic">Qué hacen los chicos para armar su mazo</span>
              </span>
            </span>
            <span className="plan-index-day-temas">
              {CLASES_CARTAS.map((c) => <span key={c.titulo}>{c.titulo}</span>)}
            </span>
            <span className="plan-index-count"><span>{PASOS_CARTAS.length} pasos</span></span>
          </button>
        </li>
      </ol>
    </section>
  )
}

/** Después del Arquitecto: la guía de las últimas clases (Fiesta y jefes extra). */
function DespedidaEntrada() {
  return (
    <section aria-label="La despedida">
      <h2 className="plan-index-act"><span>Después del Arquitecto</span> La despedida</h2>
      <ol className="plan-index-rows">
        <li>
          <a className="plan-index-jefe" href="/fiesta/guia" onMouseEnter={() => sfx.hover()}>
            <span className="plan-index-week">Últimas clases</span>
            <span className="plan-index-boss">
              <span>
                <span className="plan-index-boss-name">Fiesta y jefes extra</span>
                <span className="plan-index-boss-topic">El kahoot del taller y el repaso de SQL en el circo</span>
              </span>
            </span>
            <span className="plan-index-day-temas"><span>Malabarista</span><span>Domador</span><span>Fiesta</span></span>
          </a>
        </li>
      </ol>
    </section>
  )
}

/** En la página del Arquitecto: volver a mirar cómo arman las cartas. */
function BotonCartas({ onOpen }: { onOpen: (n?: number) => void }) {
  return <button type="button" className="plan-tool" onClick={() => onOpen(0)}>Antes: las cartas paso a paso</button>
}

/** Un paso del mazo; "Si se traban" queda escondido detrás de un botón chico. */
function PasoCartasItem({ paso: p, n, sub }: { paso: PasoCartas; n: number; sub: string }) {
  const [traban, setTraban] = useState(false)
  const [resuelto, setResuelto] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    if (!p.resuelto) return
    try {
      await navigator.clipboard.writeText(resuelto ? completar(p.resuelto) : p.resuelto.plantilla)
      sfx.click()
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1400)
    } catch { /* sin permiso de portapapeles: no pasa nada */ }
  }
  return (
    <li className="plan-v plan-v--1">
      <div className="plan-v-head">
        <span className="plan-v-num" aria-hidden>{n}</span>
        <span className="plan-v-label">{p.titulo}</span>
        <span className="plan-v-sub">{sub}</span>
        <span style={{ flex: 1 }} />
        <span className="plan-tools">
          {p.resuelto && (
            <>
              <button type="button" className="plan-tool" aria-pressed={resuelto} onClick={() => { sfx.click(); setResuelto((o) => !o) }}>
                {resuelto ? 'Ocultar solución' : 'Ver solución'}
              </button>
              <button type="button" className="plan-tool" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button>
            </>
          )}
          {p.traban && (
            <button type="button" className="plan-tool" aria-pressed={traban} aria-expanded={traban} onClick={() => { sfx.click(); setTraban((o) => !o) }}>
              Si se traban
            </button>
          )}
        </span>
      </div>
      <div className="plan-v-body">
        <p className="plan-pide"><Rich text={p.hacen} /></p>
        {p.resuelto && <CodeBlock code={p.resuelto.plantilla} answers={resuelto ? p.resuelto.respuestas : undefined} />}
        {p.ejemplo && (
          <>
            <CodeBlock code={p.ejemplo.codigo} />
            {p.ejemplo.nota && <p className="plan-cartas-nota"><Rich text={p.ejemplo.nota} /></p>}
          </>
        )}
        <div className="plan-sale">
          <span className="label-mono plan-sale-label">Listo</span>
          <div className="plan-out plan-out--py"><Rich text={p.listo} /></div>
        </div>
        {traban && p.traban && (
          <ul className="plan-cartas-reino plan-cartas-traban">
            {p.traban.map((t) => <li key={t}><Rich text={t} /></li>)}
          </ul>
        )}
      </div>
    </li>
  )
}

/** Calendario por turno: la próxima clase invertida, las que pasaron en gris. */
function CalendarioCartas() {
  // La fecha se lee recién en el navegador (así el HTML del servidor coincide).
  const [hoy, setHoy] = useState<string | null>(null)
  useEffect(() => {
    const d = new Date()
    setHoy(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  }, [])
  const proxima = hoy ? CALENDARIO_CARTAS.find((d) => d.fecha >= hoy && !d.feriado)?.fecha : undefined
  const celda = (t: string | null) => (t ? t : <span className="plan-cal-vacio" aria-label="sin clase">—</span>)
  return (
    <section className="plan-tema" aria-label="Calendario">
      <header className="plan-tema-head">
        <h2>Calendario</h2>
        <p className="plan-prepara">Mañana: {DIAS_TURNO.manana} · Tarde: {DIAS_TURNO.tarde}</p>
      </header>
      <table className="plan-cal">
        <thead>
          <tr><th className="label-mono">Día</th><th className="label-mono">Mañana</th><th className="label-mono">Tarde</th></tr>
        </thead>
        <tbody>
          {CALENDARIO_CARTAS.map((d) => {
            const clase = d.fecha === proxima ? 'plan-cal-proxima' : hoy && d.fecha < hoy ? 'plan-cal-pasado' : d.feriado ? 'plan-cal-feriado' : undefined
            return (
              <tr key={d.fecha} className={clase} aria-current={d.fecha === proxima ? 'date' : undefined}>
                <td className="plan-cal-dia">{diaCorto(d.fecha)}</td>
                <td>{celda(d.manana)}</td>
                <td>{celda(d.tarde)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/** Arriba de cada página de las cartas: título, una línea y "antes del Arquitecto". */
function CartasTop({ titulo, meta, children }: { titulo: string; meta: string; children?: ReactNode }) {
  const arq = getBossById('el-arquitecto')!
  return (
    <div className="plan-top">
      <div className="plan-where">
        <h1 className="plan-where-title">{titulo}</h1>
        <span className="plan-where-meta">{meta}</span>
      </div>
      {children ?? (
        <div className="plan-boss">
          <span>Antes de</span>
          <span className="plan-icon"><BossTopicIcon bossId={arq.id} size={14} color="hsl(var(--tx))" /></span>
          <strong>{arq.name}</strong>
        </div>
      )}
    </div>
  )
}

/** Página 1: calendario, las clases, qué es Mi Reino y lo que hay que tener listo. */
function CartasResumen({ go, abrir }: { go: (p: number) => void; abrir: (n?: number) => void }) {
  return (
    <>
      <CartasTop titulo="Las cartas, paso a paso" meta={`Desde cero hasta la muestra · ${CLASES_CARTAS.length} clases · ${PASOS_CARTAS.length} pasos`} />
      <div className="plan-page plan-cartas repaso-wipe">
        <CalendarioCartas />

        <section className="plan-tema" aria-label="Las clases">
          <header className="plan-tema-head"><h2>Las clases</h2></header>
          <ol className="plan-cartas-clases">
            {CLASES_CARTAS.map((c, i) => (
              <li key={c.titulo}>
                <button type="button" className="plan-cartas-clase" onClick={() => abrir(i + 1)} onMouseEnter={() => sfx.hover()}>
                  <span className="plan-cartas-clase-nombre">{c.titulo}</span>
                  <span className="plan-cartas-clase-tema">{c.tema}</span>
                  <span className="plan-cartas-clase-fecha">{c.fechas}</span>
                  <span aria-hidden>›</span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="plan-tema" aria-label="Qué es Mi Reino">
          <header className="plan-tema-head"><h2>Qué es Mi Reino</h2></header>
          <ul className="plan-cartas-reino">
            {MI_REINO_EXPLICADO.map((t) => <li key={t}><Rich text={t} /></li>)}
          </ul>
        </section>

        <aside className="plan-note" aria-label="Para tener en cuenta">
          <div className="plan-v-head"><span className="plan-note-label">Para tener en cuenta</span></div>
          <ul className="plan-v-body plan-cartas-reino">
            {AVISOS_CARTAS.map((t) => <li key={t}><Rich text={t} /></li>)}
          </ul>
        </aside>

        <nav className="plan-nav" aria-label="Páginas">
          <button type="button" className="repaso-ghost-btn" onClick={() => go(0)}>‹ Índice</button>
          <button type="button" className="repaso-ghost-btn" onClick={() => abrir(1)}>{CLASES_CARTAS[0].titulo} ›</button>
        </nav>
      </div>
    </>
  )
}

/** Una clase del proyecto: minuto a minuto, sus pasos y dos extras escondidos. */
function CartasClase({ n, ritmo, go, abrir }: { n: number; ritmo: Ritmo; go: (p: number) => void; abrir: (n?: number) => void }) {
  const c = CLASES_CARTAS[n - 1]
  const [extra, setExtra] = useState<'terminan' | 'panel' | null>(null)
  const alternar = (x: 'terminan' | 'panel') => { sfx.click(); setExtra((e) => (e === x ? null : x)) }
  const [verMejora, setVerMejora] = useState<MejoraId | null>(null)
  const arq = getBossById('el-arquitecto')!
  const siguiente = n < ULTIMA_CARTAS ? CLASES_CARTAS[n].titulo : arq.name
  return (
    <>
      <CartasTop titulo={c.titulo} meta={`${c.fechas} · ${c.tema}`}>
        <span className="plan-tools">
          <button type="button" className="plan-tool" aria-pressed={extra === 'terminan'} onClick={() => alternar('terminan')}>⭐ Si terminan antes</button>
          <button type="button" className="plan-tool" aria-pressed={extra === 'panel'} onClick={() => alternar('panel')}>En el panel</button>
        </span>
      </CartasTop>
      <div key={n} className="plan-page plan-cartas repaso-wipe">
        {extra === 'terminan' && (
          <div className="plan-cartas-extra">
            <p>⭐ {c.siTerminan}</p>
            {/* Después, las Mejoras ✦ de esta clase: nombre, qué practican y qué ganan */}
            {c.mejoras.length > 0 && (
              <>
                <p className="plan-cartas-mej-head">Después: Mejoras ✦</p>
                <ol className="plan-cartas-mej">
                  {c.mejoras.map((id) => (
                    <li key={id}>
                      {/* Tocar el nombre abre el código resuelto, para mostrarlo en el proyector */}
                      <button type="button" className="plan-cartas-mej-nombre" aria-expanded={verMejora === id} onClick={() => { sfx.click(); setVerMejora((v) => (v === id ? null : id)) }}>
                        <span aria-hidden>{verMejora === id ? '▾' : '▸'}</span> {MEJORA[id].titulo}
                      </button>
                      <code>{MEJORA[id].practica}</code>
                      <span className="plan-cartas-mej-premio">{MEJORA[id].premio}</span>
                      {verMejora === id && (
                        <div className="plan-cartas-mej-codigo">
                          <CodeBlock code={MEJORA[id].plantilla} answers={MEJORA[id].respuestas} />
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        )}
        {extra === 'panel' && <p className="plan-cartas-extra">{c.enElPanel}</p>}

        {/* Minuto a minuto: cada tramo ocupa lo que dura */}
        <ol className="plan-cartas-ritmo" aria-label="La clase, minuto a minuto">
          {c.tramos.map((t) => (
            <li key={t.que} style={{ flexGrow: t.min }}>
              <span className="plan-cartas-ritmo-min">{t.min}&apos;</span>
              <span className="plan-cartas-ritmo-que">{t.que}</span>
            </li>
          ))}
        </ol>

        <ol className="plan-versions plan-cartas-pasos">
          {c.pasos.map((p) => <PasoCartasItem key={p.titulo} paso={p} n={PASOS_CARTAS.indexOf(p) + 1} sub={p.donde} />)}
        </ol>

        <nav className="plan-nav" aria-label="Páginas">
          <button type="button" className="repaso-ghost-btn" onClick={() => abrir(n - 1)}>‹ {n === 1 ? 'Las cartas' : CLASES_CARTAS[n - 2].titulo}</button>
          <button type="button" className="plan-tool plan-nav-index" onClick={() => abrir(0)}>Las cartas · {n} / {ULTIMA_CARTAS}</button>
          <button type="button" className="repaso-ghost-btn" onClick={() => (n < ULTIMA_CARTAS ? abrir(n + 1) : go(paginaArquitecto(ritmo)))}>{siguiente} ›</button>
        </nav>
      </div>
    </>
  )
}

// ─── Ritmo intensivo: un jefe por clase ──────────────────────────────────────

/** Un paso del recorrido de la clase intensiva, en orden. */
type Paso =
  | { kind: 'mostrar'; ej: PlanEjercicio }
  | { kind: 'ejercicio'; ej: PlanEjercicio; n: number; refuerzo: boolean }

function pasosDe(plan: PlanIntensivo) {
  const bloques: { tema: PlanTema; pasos: Paso[] }[] = []
  let n = 0
  for (const ref of plan.temas) {
    const tema = getPlanClase(ref.clase)!.temas[ref.tema]
    const pasos: Paso[] = [
      { kind: 'mostrar', ej: tema.ejemplo },
      { kind: 'ejercicio', ej: tema.guiado, n: ++n, refuerzo: false },
    ]
    if (ref.refuerzo) pasos.push({ kind: 'ejercicio', ej: ref.refuerzo, n: ++n, refuerzo: true })
    bloques.push({ tema, pasos })
  }
  return { bloques, total: n }
}

const langDe = (bossId: string): PlanLang => PLAN_CLASES.find((c) => c.bossId === bossId)?.lang ?? 'python'

/** Los jefes del ritmo intensivo de un acto, con su número de página. */
const jefesDelActo = (type: string) =>
  PLAN_INTENSIVO.map((plan, i) => ({ plan, n: i + 1, boss: getBossById(plan.bossId)! })).filter(({ boss }) => boss.type === type)

function IndiceIntensivo({ go, openCartas }: { go: (p: number) => void; openCartas: () => void }) {
  return (
    <>
      <div className="plan-top">
        <div className="plan-where">
          <h1 className="plan-where-title">Planificación</h1>
          <span className="plan-where-meta">1 jefe por clase · 14 clases · solo Junior</span>
        </div>
        <div className="plan-legend">
          <span><b>Cada clase</b> mostrás el ejemplo, el aula hace 4 ejercicios y después pelea</span>
        </div>
      </div>

      <div className="plan-index repaso-wipe">
        {ACTOS.map((acto) => (
          <Fragment key={acto.type}>
          {acto.type === 'final' && <CartasEntrada onOpen={openCartas} />}
          <section aria-label={`${acto.roman} · ${acto.title}`}>
            <h2 className="plan-index-act"><span>{acto.roman}</span> {acto.title}</h2>
            <ol className="plan-index-rows">
              {jefesDelActo(acto.type).map(({ plan, n, boss }) => (
                <li key={plan.bossId}>
                  <button type="button" className="plan-index-jefe" onClick={() => go(n)} onMouseEnter={() => sfx.hover()}>
                    <span className="plan-index-week">Jefe {n}</span>
                    <span className="plan-index-boss">
                      <span className="plan-icon"><BossTopicIcon bossId={boss.id} size={14} color="hsl(var(--tx))" /></span>
                      <span>
                        <span className="plan-index-boss-name">{boss.name}</span>
                        <span className="plan-index-boss-topic">{boss.topic}</span>
                      </span>
                    </span>
                    <span className="plan-index-day-temas">
                      {plan.temas.map((r) => <span key={`${r.clase}-${r.tema}`}>{getPlanClase(r.clase)!.temas[r.tema].titulo}</span>)}
                    </span>
                    <span className="plan-index-count">
                      <span>{pasosDe(plan).total} ejercicios</span>
                      <span className="plan-index-day-fight">→ jefe</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
          {acto.type === 'final' && <DespedidaEntrada />}
          </Fragment>
        ))}
      </div>
    </>
  )
}

function JefePage({ plan, n, ataques, go, openCartas }: { plan: PlanIntensivo; n: number; ataques: Record<string, AtaqueInfo>; go: (p: number) => void; openCartas: () => void }) {
  const boss = getBossById(plan.bossId)!
  const lang = langDe(plan.bossId)
  const { bloques, total } = pasosDe(plan)
  const last = PLAN_INTENSIVO.length
  const prev = n > 1 ? getBossById(PLAN_INTENSIVO[n - 2].bossId) : undefined
  const next = n < last ? getBossById(PLAN_INTENSIVO[n].bossId) : undefined
  const pasos = bloques.flatMap((b) => b.pasos)

  const jump = (id: string) => {
    sfx.click()
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  let i = 0
  return (
    <>
      <div className="plan-top">
        <div className="plan-where">
          <h1 className="plan-where-title">Jefe {n} · {boss.name}</h1>
          <span className="plan-where-meta">1 clase · {total} ejercicios en Junior y después el jefe</span>
        </div>
        <div className="plan-boss">
          <span className="plan-icon"><BossTopicIcon bossId={boss.id} size={14} color="hsl(var(--tx))" /></span>
          <span>{boss.topic}</span>
          {n === paginaArquitecto('intensivo') && <BotonCartas onOpen={openCartas} />}
        </div>
      </div>

      <div className="plan-body">
        <RailIntensivo current={n} go={go} />

        <div key={n} className="plan-page repaso-wipe">
          <ol className="plan-track" aria-label="Recorrido de la clase">
            {pasos.map((p, k) => (
              <li key={k}>
                <button type="button" className={`plan-track-step plan-track-step--${p.kind}`} onClick={() => jump(`paso-${k}`)}>
                  {p.kind === 'mostrar' ? 'Mostrá' : `Ejercicio ${p.n}`}
                </button>
              </li>
            ))}
            <li><button type="button" className="plan-track-step plan-track-step--jefe" onClick={() => jump('paso-jefe')}>Jefe</button></li>
          </ol>

          {bloques.map(({ tema, pasos: delTema }) => {
            const junior = tema.ataques.filter((id) => ataques[id]?.tier === 'junior')
            const tabla = tema.ejemplo.tabla
            return (
              <section key={tema.titulo} className="plan-tema" aria-label={tema.titulo}>
                <header className="plan-tema-head">
                  <h2>{tema.titulo}</h2>
                  <p className="plan-prepara">
                    Prepara {junior.map((id, k) => (
                      <Fragment key={id}>{k > 0 && ' · '}<span className="plan-ataque">{ataques[id]?.title ?? id}</span></Fragment>
                    ))}
                  </p>
                </header>
                {tabla && <SeedTable sql={tabla} />}
                <div className="plan-versions">
                  {delTema.map((p) => {
                    const id = `paso-${i++}`
                    return p.kind === 'mostrar' ? (
                      <Exercise
                        key={id} id={id} ej={p.ej} lang={lang} kind="ejemplo"
                        className="plan-v plan-v--1"
                        head={<><span className="plan-v-label">Mostrá</span><span className="plan-v-sub">el docente en el proyector</span></>}
                      />
                    ) : (
                      <Exercise
                        key={id} id={id} ej={p.ej} lang={lang} kind="guiado"
                        className="plan-v plan-v--2"
                        seed={p.ej.tabla !== tabla ? p.ej.tabla : undefined}
                        head={<><span className="plan-v-num" aria-hidden>{p.n}</span><span className="plan-v-label">Ejercicio {p.n}</span><span className="plan-v-sub">{p.refuerzo ? 'otra vez, con otros datos' : 'con huecos, como en el jefe'}</span></>}
                      />
                    )
                  })}
                </div>
              </section>
            )
          })}

          <div id="paso-jefe" className="plan-fight">
            <span className="plan-icon plan-icon--inv"><BossTopicIcon bossId={boss.id} size={14} color="hsl(var(--tx))" /></span>
            Ahora, a pelear contra {boss.name} en Junior
          </div>

          <nav className="plan-nav" aria-label="Páginas">
            <button type="button" className="repaso-ghost-btn" onClick={() => go(n - 1)}>
              ‹ {prev ? prev.name : 'Índice'}
            </button>
            <button type="button" className="plan-tool plan-nav-index" onClick={() => go(0)}>Índice · {n} / {last}</button>
            <button type="button" className="repaso-ghost-btn" onClick={() => go(n + 1)} disabled={!next} style={{ opacity: next ? 1 : 0.35 }}>
              {next ? next.name : 'Fin'} ›
            </button>
          </nav>
        </div>
      </div>
    </>
  )
}

/** Índice compacto del ritmo intensivo: un casillero por jefe. */
function RailIntensivo({ current, go }: { current: number; go: (p: number) => void }) {
  return (
    <nav className="plan-rail" aria-label="Índice">
      <div className="plan-rail-inner">
        <button type="button" className="plan-tool plan-rail-home" onClick={() => go(0)}>‹ Índice</button>
        {ACTOS.map((acto) => (
          <div key={acto.type} className="plan-rail-act">
            <span className="plan-rail-act-name">{acto.roman}</span>
            {jefesDelActo(acto.type).map(({ n, boss }) => (
              <div key={boss.id} className="plan-rail-week">
                <span className="plan-rail-name" title={boss.name}>{boss.name}</span>
                <span className="plan-rail-days">
                  <button
                    type="button"
                    className="plan-day"
                    aria-current={n === current ? 'page' : undefined}
                    aria-label={`Jefe ${n}: ${boss.name}`}
                    onClick={() => go(n)}
                  >
                    {n}
                  </button>
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </nav>
  )
}

// ─── Un tema: 1 Ejemplo · 2 Guiado · 3 Desafío ───────────────────────────────

const VERSIONES = [
  { key: 'ejemplo', n: 1, label: 'Ejemplo', sub: 'lo muestra el docente' },
  { key: 'guiado', n: 2, label: 'Guiado', sub: 'con huecos, como Junior' },
  { key: 'desafio', n: 3, label: 'Desafío', sub: 'sin guía, como Trainee' },
] as const

function TemaBlock({ tema, lang, ataques }: { tema: PlanTema; lang: PlanLang; ataques: Record<string, AtaqueInfo> }) {
  const tabla = tema.ejemplo.tabla
  return (
    <section className="plan-tema" aria-label={tema.titulo}>
      <header className="plan-tema-head">
        <h2>{tema.titulo}</h2>
        <p className="plan-prepara">
          Prepara {tema.ataques.map((id, i) => (
            <Fragment key={id}>{i > 0 && ' · '}<span className="plan-ataque">{ataques[id]?.title ?? id}</span><span className="plan-tier">{ataques[id]?.tier === 'trainee' ? 'T' : 'J'}</span></Fragment>
          ))}
        </p>
      </header>

      {tabla && <SeedTable sql={tabla} />}

      <div className="plan-versions">
        {VERSIONES.map((v) => (
          <Exercise
            key={v.key}
            ej={tema[v.key]}
            lang={lang}
            kind={v.key}
            className={`plan-v plan-v--${v.n}`}
            seed={tema[v.key].tabla !== tabla ? tema[v.key].tabla : undefined}
            head={<><span className="plan-v-num" aria-hidden>{v.n}</span><span className="plan-v-label">{v.label}</span><span className="plan-v-sub">{v.sub}</span></>}
          />
        ))}
      </div>

      <Exercise ej={tema.gracioso} lang={lang} kind="ejemplo" className="plan-note" head={<span className="plan-note-label">Variante graciosa</span>} />

      {tema.arena && (
        <p className="plan-arena">
          <span className="label-mono">En la arena</span>
          {tema.arena.map((a) => <span key={a} className="plan-chip">{a}</span>)}
        </p>
      )}
    </section>
  )
}

/** Un ejercicio: cabecera con sus herramientas (solución, copiar) y el cuerpo. */
function Exercise({ id, ej, lang, kind, className, head, seed }: {
  /** Ancla para saltar desde el recorrido. */
  id?: string
  ej: PlanEjercicio
  lang: PlanLang
  kind: 'ejemplo' | 'guiado' | 'desafio'
  className: string
  head: ReactNode
  /** Tabla propia de este ejercicio, si no es la del tema. */
  seed?: string
}) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const hasSolution = !!(ej.respuestas?.length || ej.solucion)
  const code = open && kind === 'desafio' && ej.solucion ? ej.solucion : ej.codigo

  const copy = async () => {
    const text = lang === 'sql' && ej.tabla ? `${ej.tabla}

${ej.codigo}` : ej.codigo
    try {
      await navigator.clipboard.writeText(text)
      sfx.click()
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch { /* sin permiso de portapapeles: no pasa nada */ }
  }

  return (
    <article id={id} className={className}>
      <div className="plan-v-head">
        {head}
        <span style={{ flex: 1 }} />
        <span className="plan-tools">
          {hasSolution && (
            <button type="button" className="plan-tool" aria-pressed={open} onClick={() => { sfx.click(); setOpen((o) => !o) }}>
              {open ? 'Ocultar solución' : 'Ver solución'}
            </button>
          )}
          <button type="button" className="plan-tool" onClick={copy} title={lang === 'sql' && ej.tabla ? 'Copia la tabla y el código' : 'Copia el código'}>
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </span>
      </div>
      <div className="plan-v-body">
        {seed && <SeedTable sql={seed} />}
        <p className="plan-pide"><Rich text={ej.pide} /></p>
        <CodeBlock code={code} answers={open && kind === 'guiado' ? ej.respuestas : undefined} />
        <div className="plan-sale">
          <span className="label-mono plan-sale-label">Sale</span>
          <Output text={ej.sale} lang={lang} />
        </div>
      </div>
    </article>
  )
}

function CodeBlock({ code, answers }: { code: string; answers?: string[] }) {
  let blank = 0
  const lines = code.split('\n')
  return (
    <pre className="plan-code" aria-label="Código">
      {lines.map((line, i) => (
        <span key={i} className="plan-line">
          <span className="plan-ln" aria-hidden>{i + 1}</span>
          <span className="plan-lc">
            {line.split('___').map((part, j) => {
              if (j === 0) return <Fragment key={j}>{part || (line ? '' : ' ')}</Fragment>
              const a = answers?.[blank++]
              return (
                <Fragment key={j}>
                  {a ? <span className="plan-blank plan-blank--ok">{a}</span> : <span className="plan-blank" aria-label="hueco" />}
                  {part}
                </Fragment>
              )
            })}
          </span>
        </span>
      ))}
    </pre>
  )
}

function Output({ text, lang }: { text: string; lang: PlanLang }) {
  if (lang === 'sql') {
    const rows = text.split('\n').map((r) => r.split('|'))
    return (
      <div className="plan-out">
        <table className="plan-out-table"><tbody>
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}
        </tbody></table>
      </div>
    )
  }
  return <div className="plan-out plan-out--py">{text}</div>
}

/** La tabla con la que arranca un ejercicio SQL, leída del CREATE + INSERT. */
function SeedTable({ sql }: { sql: string }) {
  const create = sql.match(/CREATE TABLE (\w+)\s*\(([^;]*)\);/i)
  if (!create) return null
  const name = create[1]
  const columns = create[2].split(',').map((c) => c.trim().split(/\s+/)[0])
  const rows = [...sql.matchAll(/VALUES\s*\((.*)\);/gi)].map((m) =>
    (m[1].match(/'[^']*'|[^,]+/g) ?? []).map((v) => v.trim().replace(/^'|'$/g, '')),
  )
  return (
    <figure className="plan-seed">
      <figcaption className="label-mono">Tabla {name}{rows.length === 0 ? ' · vacía' : ''}</figcaption>
      <table className="plan-seed-table">
        <thead><tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
      </table>
    </figure>
  )
}

/** `código` → chip; **algo** → énfasis. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, i) =>
        i % 2 ? <code key={i} className="plan-inline">{part}</code> : (
          <Fragment key={i}>{part.split('**').map((p, k) => (k % 2 ? <strong key={k}>{p}</strong> : <Fragment key={k}>{p}</Fragment>))}</Fragment>
        ),
      )}
    </>
  )
}
