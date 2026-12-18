'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import ArchitectCanvas from '@/components/game/architect/ArchitectCanvas'
import BossSprite from '@/components/game/BossSprite'
import MascotGuide from '@/components/game/MascotGuide'
import BattleConsole, { type BattleResult } from '@/components/game/arena/BattleConsole'
import ArenaCartas, { type LadoArena } from '@/components/game/area/ArenaCartas'
import ResetBossButton from '@/components/game/ResetBossButton'
import { sfx } from '@/lib/game/architect/sound'
import { preloadPyodide } from '@/lib/game/executor'
import { MAZO_ARQUITECTO } from '@/lib/game/cartas/cpu'
import { aliasPublico } from '@/lib/game/cartas/duelos'
import {
  ARQ, GUIAS_INVOCAR, MENSAJE_REPUESTO, PLANTILLA_INVOCAR, SOLUCION_INVOCAR, mazoPublicado, vidaTrasGolpe1, type EstadoCarta,
} from '@/lib/game/cartas/arquitecto'
import {
  derrotasLocal, golpe1Local, guardarDerrotas, guardarGolpe1, registrarVictoria, victoriaPendiente,
} from '@/lib/game/cartas/arquitecto-guardado'
import { fotoPublicadaLocal, usuarioActual, type FotoPublicada } from '@/lib/game/cartas/area-store'
import type { RegistroPartida } from '@/lib/game/cartas/reglas'
import type { Boss, Challenge } from '@/types'

// ─── El Arquitecto con cartas (jefe final, Junior) ──────────────────────────
// Puerta (mazo publicado y válido) → golpe 1: invocar el mazo con código (35 %)
// → golpe final: el duelo de cartas. Perder el duelo no cuesta nada: revancha
// al toque; desde la 2.ª derrota el Arquitecto muestra el color que va a jugar.
// La victoria queda igual que en cualquier jefe (battle_records, trofeo) y
// lleva a /finale. Todo se anota primero en este navegador (ver arquitecto-guardado).

interface Props {
  boss: Boss
  initialHp: number
  initialDefeated: boolean
  /** La foto publicada del alumno (de la cuenta). Sin ella se busca la de este navegador. */
  foto: FotoPublicada | null
  /** El golpe 1 ya quedó guardado en la cuenta (attack_records). */
  golpe1Hecho: boolean
  persist?: { battleId: string; userId: string; attacksCount: number }
  victoryHref?: string
  /** Revancha de un jefe ya vencido: no guarda nada. */
  practice?: boolean
  testMode?: boolean
  /** Página de prueba sin cuenta: no guarda nada y no navega. */
  sandbox?: boolean
  /** Adónde lleva "← mapa" (en el simulador del docente, de vuelta al selector). */
  salida?: { href?: string; label: string; onClick?: () => void }
  /** La presentación: la cara del Arquitecto ocupa todo el fondo y la pelea va adelante. */
  fondo?: boolean
  /** Al ganar, sin navegar (el Arquitecto libre muestra su final ahí mismo). */
  onVictoria?: () => void
}

type Fase = 'puerta' | 'golpe1' | 'duelo' | 'victoria'

const RETO: Challenge = {
  id: ARQ.idGolpe1,
  bossId: 'el-arquitecto',
  title: 'Invocá tu mazo',
  description: '¡El Arquitecto te robó el mazo! Invocalo con código: traé la tabla `cartas` de tu reino, ordenada por la columna `poder` de mayor a menor, y mostrá cada una con tu función `carta`.',
  type: 'python',
  tier: 'junior',
  expectedOutput: '',
  initialCode: PLANTILLA_INVOCAR,
  damage: 0,
  orderIndex: 0,
  tip: 'Completá los tres huecos: la tabla se llama `cartas`, se ordena por `poder` (DESC es de mayor a menor) y cada carta se muestra con tu función `carta`.',
}

const TIP_DUELO = 'Elegí cada carta con un clic. Fijate el círculo de colores: si tu color le gana al suyo, tu carta suma +4.'

export default function ArquitectoCartas({
  boss, initialHp, initialDefeated, foto: fotoCuenta, golpe1Hecho, persist, victoryHref, practice = false, testMode = false, sandbox = false, salida, fondo = false, onVictoria,
}: Props) {
  const router = useRouter()
  const guarda = !!persist && !practice && !sandbox
  const battleId = persist?.battleId ?? null

  const [foto, setFoto] = useState<FotoPublicada | null>(fotoCuenta)
  const [listo, setListo] = useState(!!fotoCuenta)
  const mazo = useMemo(() => mazoPublicado(foto), [foto])

  const [bossHp, setBossHp] = useState(initialHp)
  const [fase, setFase] = useState<Fase>(initialDefeated ? 'victoria' : 'golpe1')
  const [hit, setHit] = useState(false)
  const [dmg, setDmg] = useState<{ id: number; value: number } | null>(null)
  const [alerta, setAlerta] = useState<{ key: number; text: string; ms?: number } | null>(null)
  const avisar = useCallback((text: string, ms?: number) => setAlerta({ key: Date.now(), text, ms }), [])

  // Sin foto en la cuenta: la de este navegador (se publicó sin red). Y el
  // progreso anotado acá: golpe 1, derrotas, victoria pendiente de subir.
  const [derrotas, setDerrotas] = useState(0)
  useEffect(() => {
    let vivo = true
    void (async () => {
      if (!fotoCuenta && !sandbox) {
        const local = fotoPublicadaLocal(await usuarioActual())
        if (vivo && local) setFoto(local)
      }
      if (vivo) setListo(true)
    })()
    if (battleId && guarda) {
      setDerrotas(derrotasLocal(battleId))
      if (victoriaPendiente(battleId)) { setFase('victoria'); setBossHp(0) }
      else if (!initialDefeated && (golpe1Hecho || golpe1Local(battleId))) {
        setFase('duelo')
        setBossHp((hp) => Math.min(hp, vidaTrasGolpe1(boss.hpMax, boss.hpMax)))
      }
    } else if (golpe1Hecho && !initialDefeated) {
      setFase('duelo')
    }
    return () => { vivo = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const fasePuerta: Fase = listo && !mazo && fase !== 'victoria' ? 'puerta' : fase

  useEffect(() => { if (fasePuerta === 'golpe1') preloadPyodide() }, [fasePuerta])

  // La puerta: Rodolfo lo dice solo.
  useEffect(() => {
    if (fasePuerta === 'puerta') avisar('Para enfrentar al Arquitecto necesitás tu mazo publicado.')
  }, [fasePuerta, avisar])

  // ── Golpe 1: la carta() guardada se prueba una vez, en silencio ──────────
  const reinoRef = useRef<Uint8Array | null>(null)
  const [estadoCarta, setEstadoCarta] = useState<EstadoCarta | null>(null)
  const prepararReino = useCallback(async (): Promise<Uint8Array> => {
    if (reinoRef.current) return reinoRef.current
    const { reinoDesdeFoto } = await import('@/lib/game/cartas/arquitecto-cliente')
    reinoRef.current = await reinoDesdeFoto(foto!)
    return reinoRef.current
  }, [foto])

  const [cargando, setCargando] = useState(false)
  const [resultado, setResultado] = useState<BattleResult | null>(null)

  const golpeado = useRef(false)
  const golpear = useCallback((code: string) => {
    if (golpeado.current) return
    golpeado.current = true
    const hp = vidaTrasGolpe1(boss.hpMax, bossHp)
    const value = bossHp - hp
    setBossHp(hp)
    setHit(true)
    setDmg({ id: Date.now(), value })
    sfx.hit()
    setTimeout(() => setHit(false), 420)
    setTimeout(() => setDmg(null), 1200)
    if (guarda && persist) void guardarGolpe1({ battleId: persist.battleId, userId: persist.userId, code, hp, attacksCount: persist.attacksCount + 1 })
    setTimeout(() => {
      setFase('duelo')
      avisar('¡Tu mazo volvió! Ahora el golpe final: ganale el duelo de cartas.', 5000)
    }, 1600)
  }, [boss.hpMax, bossHp, guarda, persist, avisar])

  const invocar = useCallback(async (code: string) => {
    if (cargando || !foto) return
    if (code.includes('___')) {
      sfx.miss()
      avisar('Todavía te falta completar lo que está en gris.')
      return
    }
    setCargando(true)
    setResultado(null)
    try {
      const [{ ejecutarInvocar, probarCartaGuardada }, reino] = await Promise.all([
        import('@/lib/game/cartas/arquitecto-cliente'), prepararReino(),
      ])
      const guardado = foto.python_code ?? ''
      let estado = estadoCarta
      if (!estado) {
        estado = await probarCartaGuardada(guardado, reino)
        setEstadoCarta(estado)
        if (estado !== 'propia') avisar(MENSAJE_REPUESTO[estado])
      }
      // Con repuesto no se vuelve a correr el código guardado (ya sabemos que no sirve).
      const r = await ejecutarInvocar(code, estado === 'propia' ? guardado : '', reino)
      const ok = !r.error && r.revision.ok
      setResultado({ isCorrect: ok, output: r.output, expected: '', error: r.error })
      if (r.error) {
        sfx.miss()
        avisar(r.error)
      } else if (!r.revision.ok) {
        sfx.miss()
        avisar(r.revision.motivo)
      } else {
        golpear(code)
      }
    } catch (e) {
      console.error('[arquitecto] invocar', e)
      setResultado({ isCorrect: false, output: '', expected: '', error: 'No se pudo cargar Python. Revisá la conexión y probá de nuevo.' })
    } finally {
      setCargando(false)
    }
  }, [cargando, foto, estadoCarta, prepararReino, avisar, golpear])

  // ── El duelo ─────────────────────────────────────────────────────────────
  const [intento, setIntento] = useState(0)
  const [perdio, setPerdio] = useState(false)
  const seed = useMemo(() => Math.floor(Math.random() * 2 ** 31) ^ intento, [intento])
  const conIntencion = derrotas >= ARQ.derrotasParaIntencion

  const ladoAlumno: LadoArena | null = useMemo(() => mazo && foto ? {
    nombre: 'Vos',
    titulo: String(foto.titulo || 'Tu mazo').slice(0, 60),
    subtitulo: aliasPublico(foto.alias),
    cartas: mazo,
    arte: foto.disenos?.frente ?? {},
    reverso: foto.disenos?.reverso ?? null,
    volteo: foto.disenos?.volteo ?? { estilo: 'giro', chispa: null, velocidad: 'normal' },
    control: { tipo: 'humano' },
    gritos: foto.gritos,
  } : null, [mazo, foto])

  const ladoArquitecto: LadoArena = useMemo(() => ({
    nombre: 'El Arquitecto',
    titulo: MAZO_ARQUITECTO.titulo,
    subtitulo: MAZO_ARQUITECTO.lema,
    cartas: MAZO_ARQUITECTO.cartas,
    arte: MAZO_ARQUITECTO.arte,
    reverso: null,
    volteo: { estilo: 'giro', chispa: null, velocidad: 'normal' },
    control: { tipo: 'cpu', estrategia: MAZO_ARQUITECTO.estrategia },
  }), [])

  const ganar = useCallback(() => {
    setDmg({ id: Date.now(), value: bossHp })
    setBossHp(0)
    setHit(true)
    sfx.powerdown()
    setTimeout(() => setHit(false), 420)
    setTimeout(() => setDmg(null), 1200)
    if (guarda && persist) {
      // Primero en este navegador, después en la cuenta: la red nunca le saca la victoria.
      void registrarVictoria({ battleId: persist.battleId, userId: persist.userId, attacksCount: persist.attacksCount + 1, at: new Date().toISOString() })
      import('@/lib/game/reino-store').then(({ grantTrophy }) => grantTrophy(boss))
    }
    setTimeout(() => {
      setFase('victoria')
      if (victoryHref && !practice && !sandbox) setTimeout(() => router.push(victoryHref), 2200)
      if (onVictoria) setTimeout(onVictoria, 2200)
    }, 1400)
  }, [bossHp, guarda, persist, boss, victoryHref, practice, sandbox, router, onVictoria])

  const alTerminar = useCallback((r: RegistroPartida) => {
    if (r.ganador === 'a') { ganar(); return }
    const n = derrotas + 1
    setDerrotas(n)
    if (guarda && battleId) guardarDerrotas(battleId, n)
    setPerdio(true)
    // En el duelo, Rodolfo habla y se vuelve a esconder: su globo no tiene que tapar la mesa.
    avisar(n === ARQ.derrotasParaIntencion
      ? 'Te ayudo: mirá qué color va a jugar. El Arquitecto ya eligió y no puede cambiar.'
      : r.ganador === 'empate' ? '¡Empate! Para vencerlo hay que ganar. ¡Revancha!' : 'No pasa nada: no perdiste nada. ¡Revancha!', 5000)
  }, [derrotas, guarda, battleId, ganar, avisar])

  const revancha = useCallback(() => {
    setPerdio(false)
    setIntento((i) => i + 1)
  }, [])

  const exitHref = sandbox ? '/dev/arquitecto' : '/dashboard'
  const tip = fasePuerta === 'golpe1' ? RETO.tip : fasePuerta === 'duelo' ? (conIntencion ? 'Te ayudo: arriba, al lado de su carta boca abajo, ves el color que va a jugar el Arquitecto. Siempre dice la verdad.' : TIP_DUELO) : undefined

  return (
    <div className={`arena${fondo ? ' arena--fondo' : ''}`}>
      {fondo && <FondoArquitecto integridad={fasePuerta === 'victoria' ? 0.12 : bossHp / boss.hpMax} vivo={fasePuerta !== 'victoria'} golpe={hit} />}
      <MascotGuide tip={tip} alert={alerta} />

      <header className="arena-top">
        {salida?.onClick
          ? <button type="button" className="arena-link" onClick={salida.onClick}>← {salida.label}</button>
          : <a href={salida?.href ?? exitHref} className="arena-link">← {salida?.label ?? 'mapa'}</a>}
        {/* En la presentación, sin etiquetas: solo el nombre y la vida. */}
        {!fondo && <span className="arena-tag">{boss.title}</span>}
        <span className="arena-top-spacer" />
        {!fondo && (fasePuerta === 'golpe1' || fasePuerta === 'duelo') && (
          <span className="arena-steps" role="group" aria-label="Golpes">
            <span className={`arena-step${fasePuerta === 'golpe1' ? ' arena-step--on' : ' arena-step--done'}`}>invocar{fasePuerta === 'duelo' ? ' ✓' : ''}</span>
            <span className={`arena-step${fasePuerta === 'duelo' ? ' arena-step--on' : ''}`}>duelo</span>
          </span>
        )}
      </header>

      <div className={`arena-grid${fasePuerta === 'duelo' || fondo ? ' arena-grid--duelo' : ''}`}>
        <section className="arena-boss" aria-label={`Jefe: ${boss.name}`}>
          <div className="arena-sprite">
            <div className={`arena-sprite-zoom${hit ? ' animate-damage-flash-v2' : ''}`} style={{ ['--z' as string]: 1.6, ['--z-sm' as string]: 0.9 }}>
              <BossSprite boss={boss} size="lg" defeated={fasePuerta === 'victoria'} animated={fasePuerta !== 'victoria'} hpRatio={bossHp / boss.hpMax} />
            </div>
            {dmg && <div key={dmg.id} className="arena-dmg animate-float-dmg select-none" style={{ left: '45%' }}>−{dmg.value}</div>}
          </div>
          <div className="arena-name">
            <span>{boss.name}</span>
            {!(fondo && fasePuerta !== 'duelo') && <small>{fasePuerta === 'duelo' ? 'El duelo de cartas' : boss.topic}</small>}
          </div>
          <SegBar value={bossHp} max={boss.hpMax} label={`Vida de ${boss.name}`} />
          <div className="arena-num">{fasePuerta === 'victoria' ? `derrotado · clase ${boss.classNumber} completada` : `${bossHp} / ${boss.hpMax}`}</div>
        </section>

        <section className="arena-work">
          {practice && (
            <p className="arena-note" role="status">Modo práctica: ya derrotaste a {boss.name}. No cambia tu progreso.</p>
          )}

          {!listo ? (
            <p className="arena-note" role="status">Buscando tu mazo…</p>
          ) : fasePuerta === 'puerta' ? (
            <div className="arena-end">
              <div className="arena-end-title arena-end-title--lost">SIN MAZO</div>
              <p>Para enfrentar al Arquitecto necesitás tu mazo publicado{foto ? ' y que cumpla las reglas' : ''}.</p>
              <div className="arena-choices">
                <a href="/area-trabajo" className="arena-go">Ir a AreaTrabajo ▸</a>
              </div>
            </div>
          ) : fasePuerta === 'victoria' ? (
            <div className="arena-end">
              <div className="arena-end-title animate-victory">VICTORIA</div>
              <p>{practice ? <>Le volviste a ganar a <strong>{boss.name}</strong>. Era práctica: sin premios.</> : <>Derrotaste a <strong>{boss.name}</strong> con tu mazo.</>}</p>
              <div className="arena-choices">
                {onVictoria
                  ? <button type="button" className="arena-go" onClick={onVictoria}>seguir ▸</button>
                  : victoryHref && !practice && !sandbox
                  ? <a href={victoryHref} className="arena-go">seguir ▸</a>
                  : salida?.onClick
                    ? <button type="button" className="arena-go" onClick={salida.onClick}>← {salida.label}</button>
                    : <a href={salida?.href ?? exitHref} className="arena-go">← volver al mapa</a>}
              </div>
              {testMode && !sandbox && <div style={{ marginTop: 10 }}><ResetBossButton bossId={boss.id} onDone={() => window.location.reload()} /></div>}
            </div>
          ) : fasePuerta === 'golpe1' ? (
            <>
              <BattleConsole
                boss={boss}
                challenge={RETO}
                onSubmit={invocar}
                isLoading={cargando}
                lastResult={resultado}
                lastDamage={resultado?.isCorrect ? Math.round(boss.hpMax * ARQ.golpe1) : null}
                goLabel="invocar"
                sinAtajo={fondo}
                guias={GUIAS_INVOCAR}
                wrongLabel="✗ Tu mazo todavía no apareció"
              />
              {testMode && (
                <div className="arena-tools">
                  <span style={{ color: 'hsl(var(--accent))' }}>test</span>
                  <button type="button" disabled={cargando} onClick={() => invocar(SOLUCION_INVOCAR)}>invocar bien</button>
                  {!sandbox && <ResetBossButton bossId={boss.id} onDone={() => window.location.reload()} />}
                </div>
              )}
            </>
          ) : ladoAlumno ? (
            <>
              <ArenaCartas
                key={intento}
                a={ladoAlumno}
                b={ladoArquitecto}
                seed={seed}
                onFin={alTerminar}
                onRevancha={perdio ? revancha : undefined}
                mostrarIntencion={conIntencion}
              />
              {testMode && (
                <div className="arena-tools">
                  <span style={{ color: 'hsl(var(--accent))' }}>test</span>
                  <button type="button" onClick={ganar}>ganar duelo</button>
                  <span className="arena-num">derrotas: {derrotas}</span>
                  {!sandbox && <ResetBossButton bossId={boss.id} onDone={() => window.location.reload()} />}
                </div>
              )}
            </>
          ) : null}
        </section>
      </div>
    </div>
  )
}

/** Barra de vida por segmentos (la misma de las batallas). */
function SegBar({ value, max, label }: { value: number; max: number; label: string }) {
  const segs = 30
  const on = Math.ceil((Math.max(0, value) / max) * segs)
  return (
    <div className="arena-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      {Array.from({ length: segs }, (_, i) => <span key={i} className={i < on ? 'on' : undefined} />)}
    </div>
  )
}

// La cara del Arquitecto de fondo, a pantalla completa (la presentación). Se
// pinta con el color de texto del tema, así se ve en los 3 temas, y se deshace
// con la vida como el sprite de siempre.
export function FondoArquitecto({ integridad, vivo, golpe }: { integridad: number; vivo: boolean; golpe: boolean }) {
  const [tinta, setTinta] = useState<string | null>(null)
  useEffect(() => {
    const tx = getComputedStyle(document.documentElement).getPropertyValue('--tx').trim()
    setTinta(tx ? `hsl(${tx})` : '#BFE9FF')
  }, [])
  if (!tinta) return null
  return (
    <div className={`arq-fondo${golpe ? ' animate-damage-flash-v2' : ''}`} aria-hidden>
      <div className={`arq-fondo-cara${vivo ? ' animate-boss-idle' : ''}`}>
        <ArchitectCanvas mode="ascii" integrity={integridad} color={tinta} bg="transparent" animate={vivo} label="" />
      </div>
    </div>
  )
}
