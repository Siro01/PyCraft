'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import MapArt from '@/components/game/map/MapArt'
import { BossNode, ChestNode, PlaceNode, type NodeState, type PlaceKind } from '@/components/game/map/MapNodeIcon'
import ChestStickerToy from '@/components/game/stickers/ChestStickerToy'
import { ACT_MAPS, MAP_PALETTES, key, type ActMapDef, type MapChest } from '@/lib/game/act-maps'
import { getChestSticker } from '@/lib/game/chest-stickers'
import { bandedGradient } from '@/components/ui/PixelFX'
import type { CofreMapa } from '@/lib/game/presentacion'

// ─── El recorrido por el mapa de jefes ──────────────────────────────────────
// Recorre los 4 actos despacio, con el mapa de verdad (el mismo dibujo que ven
// los chicos), con los jefes vencidos marcados. En cada acto se abre el cofre a
// la vista, la cámara se acerca al cofre secreto, se destapa su camino y se
// abre: aparece lo que tenía adentro y cuántos lo encontraron. Un cofre que
// nadie encontró queda cerrado (el del Acto IV, además, es un secreto del final).
// Arriba a la derecha se van sumando los cofres secretos encontrados.
// No guarda nada: es solo dibujo (no usa ActMap, que reclama cofres).

const TILE = 30
const W = 32 * TILE
const H = 18 * TILE
const ZOOM = 1.6
/** Dónde queda el cofre en la vista de cerca (a la izquierda: a la derecha va la tarjeta). */
const FOCO_X = 0.34

const T = {
  entra: 1400, // el acto aparece entero
  cofre: 1700, // se abre el cofre a la vista
  viaja: 2400, // la cámara va hasta el cofre secreto
  paso: 90, // cada casilla del camino escondido (MapArt)
  lee: 4600, // la tarjeta con lo que tenía, a la vista
  aleja: 1300, // la cámara vuelve a mostrar el acto entero
  final: 4500, // al terminar, el total a la vista
}

interface Acto {
  act: ActMapDef
  visible: MapChest | undefined
  secreto: MapChest | undefined
  cofre: CofreMapa | undefined
  pasos: number
  t0: number
  tViaja: number
  tAbre: number
  tAleja: number
  fin: number
}

/** Casillas del camino escondido de un cofre (para saber cuánto tarda en dibujarse). */
function pasosDe(act: ActMapDef, id: string) {
  const r = act.routes.find((x) => x.hidden === id)
  if (!r) return 0
  let n = 0
  for (let i = 0; i < r.pts.length - 1; i++) n += Math.abs(r.pts[i + 1][0] - r.pts[i][0]) + Math.abs(r.pts[i + 1][1] - r.pts[i][1])
  return n
}

function guion(cofres: CofreMapa[]) {
  let t = 300
  const actos: Acto[] = ACT_MAPS.map((act) => {
    const visible = act.chests.find((c) => c.kind === 'cofre')
    const secreto = act.chests.find((c) => c.kind === 'secreto')
    const cofre = secreto ? cofres.find((c) => c.id === secreto.id) : undefined
    const pasos = secreto ? pasosDe(act, secreto.id) : 0
    const t0 = t
    const tViaja = t0 + T.entra + T.cofre
    const tAbre = tViaja + T.viaja + ((cofre?.abiertos ?? 0) > 0 ? pasos * T.paso + 300 : 300)
    const tAleja = tAbre + T.lee
    const fin = tAleja + T.aleja
    t = fin
    return { act, visible, secreto, cofre, pasos, t0, tViaja, tAbre, tAleja, fin }
  })
  return { actos, fin: t + T.final }
}

export function duracionMapa(cofres: CofreMapa[]) {
  return Math.round(guion(cofres).fin)
}

const cx = (x: number) => (x + 0.5) * TILE
const cy = (y: number) => (y + 0.5) * TILE

export default function MapaCofres({ total, cofres, jefes, reduced }: { total: number; cofres: CofreMapa[]; jefes: string[]; reduced: boolean }) {
  const g = guion(cofres)
  const [t, setT] = useState(reduced ? Number.MAX_SAFE_INTEGER : 0)
  const caja = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(1)

  useEffect(() => {
    if (reduced) return
    const t0 = performance.now()
    const id = setInterval(() => setT(performance.now() - t0), 50)
    return () => clearInterval(id)
  }, [reduced])

  useEffect(() => {
    const el = caja.current
    if (!el) return
    const medir = () => setEscala(el.clientWidth / W)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Con movimiento reducido (o al final) queda el último acto a la vista.
  const k = Math.max(0, g.actos.findIndex((a) => t < a.fin))
  const actual = t >= g.actos[g.actos.length - 1].fin ? g.actos[g.actos.length - 1] : g.actos[k]
  const { act } = actual
  const encontrados = g.actos.reduce((n, a) => n + (t >= a.tAbre && a.cofre?.abiertos ? a.cofre.abiertos : 0), 0)
  const terminado = t >= g.actos[g.actos.length - 1].fin

  // Cámara: entre la entrada del camino escondido y el cofre secreto.
  const cerca = !reduced && t >= actual.tViaja && t < actual.tAleja && !!actual.secreto
  let camara = 'translate(0px, 0px) scale(1)'
  // La tarjeta va del lado contrario al cofre, para no taparlo.
  let tarjetaIzq = false
  if (actual.secreto) {
    const e = actual.secreto.entrance ?? actual.secreto
    const fx = (cx(e.x) + cx(actual.secreto.x)) / 2
    const fy = (cy(e.y) + cy(actual.secreto.y)) / 2
    const lado = fx > W / 2 ? 1 - FOCO_X : FOCO_X
    const tx = Math.min(0, Math.max(W - W * ZOOM, W * lado - fx * ZOOM))
    const ty = Math.min(0, Math.max(H - H * ZOOM, H / 2 - fy * ZOOM))
    tarjetaIzq = cx(actual.secreto.x) * ZOOM + tx > W / 2
    if (cerca) camara = `translate(${tx}px, ${ty}px) scale(${ZOOM})`
  }

  const abierto = (actual.cofre?.abiertos ?? 0) > 0
  const destapado = abierto && t >= actual.tViaja + T.viaja
  const secretoAbierto = abierto && t >= actual.tAbre
  const visibleAbierto = t >= actual.t0 + T.entra
  const conTarjeta = t >= actual.tAbre + 300 && t < actual.tAleja
  const paleta = MAP_PALETTES[act.palette] as CSSProperties
  const bossSize = 35, placeSize = 45, chestSize = 28

  const estado = (bossId: string): NodeState =>
    jefes.includes(bossId) ? 'defeated' : bossId === 'el-arquitecto' ? 'current' : 'locked'

  const lugares: { kind: PlaceKind; p: { x: number; y: number } }[] = [
    { kind: 'playground', p: act.playground },
    { kind: 'practice', p: act.practice },
    { kind: 'shop', p: act.mercader },
    { kind: 'library', p: act.library },
    ...(act.reino ? [{ kind: 'reino' as const, p: act.reino }] : []),
  ]

  return (
    <div style={{ width: 'min(1080px, 94vw, 112vh)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 10 }}>
        <div key={act.key} className="pres-aparece" style={{ textAlign: 'left' }}>
          <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 'clamp(0.8rem, 1.5vw, 1.05rem)', letterSpacing: '0.14em', color: 'hsl(var(--tx3))' }}>{act.roman}</div>
          <div style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: 'clamp(1.8rem, 4vw, 3rem)', lineHeight: 0.95, color: 'hsl(var(--tx))' }}>{act.title}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 'clamp(0.75rem, 1.4vw, 1rem)', letterSpacing: '0.12em', color: 'hsl(var(--tx3))' }}>COFRES SECRETOS ENCONTRADOS</div>
          <div className="wallpaper-title" style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: terminado ? 'clamp(3rem, 7vw, 5.2rem)' : 'clamp(2rem, 4.4vw, 3.2rem)', lineHeight: 0.9, backgroundImage: bandedGradient(), WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', transition: 'font-size 600ms ease' }}>
            {reduced ? total : Math.min(total, encontrados)}
          </div>
        </div>
      </div>

      {/* El mapa del acto, con su paleta, en una ventana de borde duro. */}
      <div ref={caja} style={{
        ...paleta, position: 'relative', width: '100%', aspectRatio: `${W} / ${H}`, overflow: 'hidden',
        background: 'hsl(var(--bg))', border: '2px solid hsl(var(--tx))', boxShadow: '8px 8px 0 hsl(var(--tx) / 0.2)',
      }}>
        {/* Se mide una sola vez la caja (sin key): cada acto nuevo entra con un fundido adentro. */}
        <div key={`m-${act.key}`} className="pres-aparece" aria-hidden style={{ position: 'absolute', inset: 0 }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${escala})`, transformOrigin: '0 0' }}>
          <div className={act.ascii ? 'map-stage--ascii' : undefined} style={{
            position: 'absolute', inset: 0, transformOrigin: '0 0', transform: camara,
            transition: reduced ? 'none' : `transform ${cerca ? T.viaja : T.aleja}ms cubic-bezier(.65,0,.35,1)`,
          }}>
            <MapArt act={act} revealed={destapado && actual.secreto ? [actual.secreto.id] : []} fresh={destapado && actual.secreto ? actual.secreto.id : null} />

            {act.nodes.map((n) => {
              const boss = act.bosses.find((b) => b.id === n.bossId)
              if (!boss) return null
              return (
                <div key={key(n.x, n.y)} style={{ position: 'absolute', left: cx(n.x) - bossSize / 2, top: cy(n.y) - bossSize / 2, width: bossSize, height: bossSize, zIndex: 3 }}>
                  <BossNode boss={boss} state={estado(n.bossId)} focused={false} size={bossSize} final={act.ascii} />
                </div>
              )
            })}
            {lugares.map((s) => (
              <div key={key(s.p.x, s.p.y)} style={{ position: 'absolute', left: cx(s.p.x) - placeSize / 2, top: cy(s.p.y) + TILE * 0.3 - placeSize, width: placeSize, height: placeSize, zIndex: 3 }}>
                <PlaceNode kind={s.kind} open focused={false} size={placeSize} />
              </div>
            ))}
            {actual.visible && (
              <div style={{ position: 'absolute', left: cx(actual.visible.x) - chestSize / 2, top: cy(actual.visible.y) - chestSize * 0.62, width: chestSize, height: chestSize, zIndex: 3 }}>
                <ChestNode focused={false} size={chestSize} kind="cofre" opened={visibleAbierto} fresh={visibleAbierto} />
              </div>
            )}
            {actual.visible && visibleAbierto && (
              <Etiqueta x={cx(actual.visible.x)} y={cy(actual.visible.y) + chestSize * 0.5} texto={getChestSticker(actual.visible.id)?.name ?? ''} />
            )}
            {actual.secreto && secretoAbierto && (
              <div style={{ position: 'absolute', left: cx(actual.secreto.x) - chestSize / 2, top: cy(actual.secreto.y) - chestSize * 0.62, width: chestSize, height: chestSize, zIndex: 3 }}>
                <ChestNode focused={false} size={chestSize} kind="secreto" opened fresh />
              </div>
            )}
          </div>
        </div>
        </div>

        {/* Lo que tenía adentro el cofre secreto (fuera de la cámara, siempre del mismo tamaño). */}
        {/* Solo si alguien lo abrió: el cofre del Acto IV guarda el secreto del final. */}
        {conTarjeta && abierto && actual.secreto && (
          <Tarjeta id={actual.secreto.id} abiertos={actual.cofre?.abiertos ?? null} izq={tarjetaIzq} escala={escala} />
        )}
        {t >= actual.tAbre && t < actual.tAleja && !abierto && actual.secreto && (
          <div className="pres-aparece" style={{ ...tarjetaBase, fontSize: 16 * escala, ...(tarjetaIzq ? { left: '3%', right: 'auto' } : {}), alignItems: 'center', textAlign: 'center' }}>
            <span style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: '4em', lineHeight: 1, color: 'hsl(var(--tx3))' }}>?</span>
            <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: '1em', color: 'hsl(var(--tx2))' }}>Este cofre secreto<br />sigue escondido.</span>
          </div>
        )}
      </div>
      <p className="sr-only">
        {total} cofres secretos encontrados. {g.actos.map((a) => {
          const s = a.secreto ? getChestSticker(a.secreto.id) : undefined
          return `${a.act.roman}: ${a.cofre?.abiertos ? `${s?.name}, ${a.cofre.abiertos} veces` : 'sin encontrar'}`
        }).join('; ')}.
      </p>
    </div>
  )
}

const tarjetaBase: CSSProperties = {
  position: 'absolute', right: '3%', top: '50%', transform: 'translateY(-50%)', width: 'min(34%, 290px)', maxHeight: '90%',
  // Todo en em: la tarjeta crece y se achica con el mapa (fontSize = 16px × escala).
  display: 'flex', flexDirection: 'column', gap: '0.5em', padding: '1.1em', overflow: 'hidden',
  background: 'hsl(var(--bg))', border: '2px solid hsl(var(--tx))', boxShadow: '6px 6px 0 hsl(var(--tx) / 0.25)', zIndex: 6,
}

function Tarjeta({ id, abiertos, izq, escala }: { id: string; abiertos: number | null; izq: boolean; escala: number }) {
  const def = getChestSticker(id)
  if (!def) return null
  // El sticker es de 16 px: múltiplos de 16 quedan nítidos.
  const lado = Math.max(32, Math.round((88 * escala) / 16) * 16)
  return (
    <div className="pres-aparece" style={{ ...tarjetaBase, fontSize: 16 * escala, ...(izq ? { left: '3%', right: 'auto' } : {}) }}>
      <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: '0.8em', letterSpacing: '0.14em', color: 'hsl(var(--tx3))' }}>COFRE SECRETO</div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <ChestStickerToy id={id} size={lado} bubble="none" interactive={false} demo />
      </div>
      <div style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: '2.1em', lineHeight: 1, color: 'hsl(var(--tx))' }}>{def.name}</div>
      {abiertos !== null && (
        <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: '1.05em', color: 'hsl(var(--accent))', borderTop: '2px solid hsl(var(--tx3))', paddingTop: '0.5em' }}>
          lo encontraron {abiertos} {abiertos === 1 ? 'vez' : 'veces'}
        </div>
      )}
    </div>
  )
}

/** El nombre de lo que había en el cofre a la vista, en un recuadrito debajo. */
function Etiqueta({ x, y, texto }: { x: number; y: number; texto: string }) {
  return (
    <div className="pres-aparece" style={{
      position: 'absolute', left: x, top: y + 4, transform: 'translateX(-50%)', zIndex: 4, whiteSpace: 'nowrap',
      fontFamily: 'var(--font-mono), monospace', fontSize: 11, lineHeight: '16px', padding: '0 5px',
      background: 'hsl(var(--bg))', border: '1.5px solid hsl(var(--tx))', color: 'hsl(var(--tx))',
    }}>
      {texto}
    </div>
  )
}
