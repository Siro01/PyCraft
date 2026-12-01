'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sfx } from '@/lib/game/architect/sound'
import { PALETA, colorDe, type Espejo } from '@/lib/game/cartas/paleta'
import type { EstadoGuardado } from '@/lib/game/cartas/area-store'
import {
  AVATAR, AVATAR_VACIO, PLANTILLAS_AVATAR, avatarVacio, rampasPermitidas, sanearHerramientas,
  type AvatarDatos, type HerramientaAvatar,
} from '@/lib/game/avatar/avatar'
import { ANIMACIONES_AVATAR, animacionDisponible } from '@/lib/game/avatar/animaciones'
import { cargarMiAvatar, guardarMiAvatar } from '@/lib/game/avatar/store'
import { getShopOwned } from '@/lib/storage/local-store'
import Win from '@/components/ui/Win'
import EditorPixel, { type Herramienta } from '@/components/game/area/EditorPixel'
import PixelArte from '@/components/game/area/PixelArte'
import { BotonIcono, ESPEJOS, HERRAMIENTAS, Muestra } from '@/components/game/area/PanelDiseno'
import { ICON_DESHACER, ICON_TACHO } from '@/components/game/area/iconos'
import AvatarPixel from './AvatarPixel'

// ─── MI_AVATAR.EXE ──────────────────────────────────────────────────────────
// El dibujo que va al lado del nombre. Mismo editor que las cartas; las
// herramientas aparecen a medida que el docente las prende (con un brillito
// hasta que el alumno las toca). Se guarda solo, primero en esta PC.

const vt = 'var(--font-text), monospace'

/** Qué herramienta del editor pide cada permiso del docente. */
const PERMISO: Record<Herramienta, HerramientaAvatar> = {
  lapiz: 'lapiz', goma: 'goma', balde: 'balde', gotero: 'gotero', sombra: 'sombra_luz', luz: 'sombra_luz',
}

const CLAVE_VISTAS = 'pysql:avatar-vistas'
function leerVistas(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(CLAVE_VISTAS) ?? '[]') as string[]) } catch { return new Set() }
}

const ESTADO: Record<EstadoGuardado, string> = {
  guardado: 'guardado', guardando: 'guardando…', local: 'guardado en esta PC', navegador: 'guardado en este navegador',
}

interface Props {
  /** Lo que habilitó el docente para el aula (ids de HerramientaAvatar). */
  herramientas: string[]
  nombre?: string
}

export default function AvatarApp({ herramientas: permisos, nombre }: Props) {
  const herr = useMemo(() => sanearHerramientas(permisos), [permisos])
  const [avatar, setAvatar] = useState<AvatarDatos | null>(null)
  const [estado, setEstado] = useState<EstadoGuardado>('guardado')
  const [cuadro, setCuadro] = useState<1 | 2>(1)
  const [color, setColor] = useState(colorDe('carmesi', 1))
  const [herramienta, setHerramienta] = useState<Herramienta>('lapiz')
  const [espejo, setEspejo] = useState<Espejo>('ninguno')
  const [compradas, setCompradas] = useState<Set<string>>(new Set())
  const [vistas, setVistas] = useState<Set<string> | null>(null)
  const historial = useRef<{ 1: string[]; 2: string[] }>({ 1: [], 2: [] })
  const pendiente = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ultimo = useRef<AvatarDatos | null>(null)

  useEffect(() => {
    let vivo = true
    cargarMiAvatar().then(({ avatar: a, estado: e }) => { if (vivo) { setAvatar(a); setEstado(e) } })
    setCompradas(new Set(getShopOwned().map((o) => o.id)))
    setVistas(leerVistas())
    return () => { vivo = false }
  }, [])

  // Si el docente apaga una herramienta, se vuelve al lápiz (el dibujo no se toca).
  useEffect(() => {
    if (!herr.has(PERMISO[herramienta])) setHerramienta('lapiz')
    if (!herr.has('espejo')) setEspejo('ninguno')
    if (!herr.has('cuadro2')) setCuadro(1)
  }, [herr, herramienta])

  const guardar = useCallback((a: AvatarDatos) => {
    ultimo.current = a
    if (pendiente.current) clearTimeout(pendiente.current)
    setEstado('guardando')
    pendiente.current = setTimeout(() => {
      pendiente.current = null
      guardarMiAvatar(a).then(setEstado)
    }, 700)
  }, [])

  // Al salir con un guardado pendiente, se guarda igual.
  useEffect(() => () => {
    if (pendiente.current && ultimo.current) { clearTimeout(pendiente.current); void guardarMiAvatar(ultimo.current) }
  }, [])

  const cambiar = (f: (a: AvatarDatos) => AvatarDatos) => {
    setAvatar((prev) => {
      const next = f(prev ?? AVATAR_VACIO)
      guardar(next)
      return next
    })
  }

  const marcarVista = (id: string) => {
    setVistas((prev) => {
      if (!prev || prev.has(id)) return prev
      const next = new Set(prev).add(id)
      try { localStorage.setItem(CLAVE_VISTAS, JSON.stringify([...next])) } catch { /* nada */ }
      return next
    })
  }
  /** Herramienta recién habilitada que el alumno todavía no tocó. */
  const esNueva = (id: HerramientaAvatar) => vistas !== null && herr.has(id) && id !== 'lapiz' && id !== 'goma' && !vistas.has(id)
  const nuevo = (id: HerramientaAvatar, key: string, children: ReactNode) =>
    <span key={key} className={esNueva(id) ? 'avatar-nuevo' : undefined} style={{ display: 'inline-flex' }}>{children}</span>

  if (!avatar) {
    return <p style={{ fontFamily: vt, fontSize: 20, margin: 0, padding: 16 }}>Abriendo tu avatar…</p>
  }

  const valor = cuadro === 2 ? (avatar.cuadro2 ?? avatarVacio()) : avatar.pixeles
  const setValor = (p: string) => cambiar((a) => (cuadro === 2 ? { ...a, cuadro2: p } : { ...a, pixeles: p }))
  const guardarPaso = () => {
    const pila = historial.current[cuadro]
    pila.push(valor)
    if (pila.length > 40) pila.shift()
  }
  const deshacer = () => {
    const prev = historial.current[cuadro].pop()
    if (prev === undefined) return
    sfx.click()
    setValor(prev)
  }

  const rampas = rampasPermitidas(herr)
  const herramientasVisibles = HERRAMIENTAS.filter((t) => herr.has(PERMISO[t.id]))
  const elegirColor = (id: string) => { sfx.click(); setColor(id); if (herramienta === 'goma' || herramienta === 'gotero') setHerramienta('lapiz') }
  const animaciones = ANIMACIONES_AVATAR.filter((a) => animacionDisponible(a, compradas, herr))
  const hayParaComprar = ANIMACIONES_AVATAR.some((a) => a.shopId && !compradas.has(a.shopId))

  return (
    <div className="flex justify-center p-2 sm:p-6">
      <Win title="MI_AVATAR.EXE" active style={{ width: '100%', maxWidth: 980 }} bodyStyle={{ padding: '16px 18px' }}
        right={<span className="label-mono" style={{ color: 'inherit' }}>{ESTADO[estado]}</span>}>
        <div className="flex flex-wrap gap-6 items-start">
          {/* El lienzo */}
          <div className="flex flex-col gap-2">
            {herr.has('cuadro2') && (
              <div className="flex gap-2" role="group" aria-label="Qué cuadro dibujás">
                {([1, 2] as const).map((n) =>
                  nuevo(n === 2 ? 'cuadro2' : 'lapiz', String(n), (
                    <button type="button" className="sys-tool" aria-pressed={cuadro === n}
                      title={n === 1 ? 'Tu avatar' : 'El segundo cuadro: se ve un ratito con la animación Parpadeo'}
                      onClick={() => { sfx.tab(); setCuadro(n); if (n === 2) marcarVista('cuadro2') }}>Cuadro {n}</button>
                  )))}
                {cuadro === 2 && (
                  <button type="button" className="sys-tool" title="Copia el cuadro 1 acá, para cambiarle solo un detalle (los ojos, la boca…)"
                    onClick={() => { guardarPaso(); sfx.confirm(); setValor(avatar.pixeles) }}>copiar el 1</button>
                )}
              </div>
            )}
            <EditorPixel
              w={AVATAR.w} h={AVATAR.h} valor={valor} color={color} herramienta={herramienta} espejo={espejo} celda={20}
              onCambio={setValor}
              onTrazo={guardarPaso}
              onGotero={(c) => { setColor(c); setHerramienta('lapiz'); sfx.click() }}
              etiqueta={cuadro === 2 ? 'Cuadro 2 de tu avatar' : 'Tu avatar'}
            />
            <div className="flex flex-wrap gap-1.5">
              <BotonIcono icono={ICON_DESHACER} nombre="Deshacer" onClick={deshacer} />
              <BotonIcono icono={ICON_TACHO} nombre="Borrar todo" onClick={() => { guardarPaso(); sfx.trash(); setValor(avatarVacio()) }} />
            </div>
          </div>

          {/* Herramientas y paleta */}
          <div className="flex flex-col gap-3" style={{ flex: '1 1 220px', minWidth: 0, maxWidth: 300 }}>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Herramienta">
              {herramientasVisibles.map((t) =>
                nuevo(PERMISO[t.id], String(t.id), (
                  <BotonIcono icono={t.icono} nombre={`${t.nombre}: ${t.ayuda}`} activo={herramienta === t.id}
                    onClick={() => { sfx.click(); setHerramienta(t.id); marcarVista(PERMISO[t.id]) }} />
                )))}
            </div>
            {herr.has('espejo') && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Espejo">
                {ESPEJOS.map((e) =>
                  nuevo("espejo", String(e.id), (
                    <BotonIcono icono={e.icono} nombre={e.nombre} activo={espejo === e.id} onClick={() => { sfx.click(); setEspejo(e.id); marcarVista('espejo') }} />
                  )))}
              </div>
            )}
            <div className="flex items-start gap-2" role="group" aria-label="Paleta PyCraft">
              <span aria-label="Color elegido" title="Color elegido" style={{ width: 34, height: 34, flexShrink: 0, border: '2px solid hsl(var(--tx))', background: PALETA.find((c) => c.id === color)?.hex ?? 'transparent', boxShadow: '3px 3px 0 hsl(var(--tx) / 0.14)' }} />
              <span className={esNueva('paleta_completa') ? 'avatar-nuevo' : undefined} onPointerDown={() => marcarVista('paleta_completa')}
                style={{ display: 'grid', gridTemplateColumns: `repeat(${rampas.length}, 20px)`, gap: 2 }}>
                {[2, 1, 0].flatMap((nivel) => rampas.map((r) => {
                  const c = PALETA.find((x) => x.rampa === r.id && x.nivel === nivel)
                  return c ? <Muestra key={c.id} hex={c.hex} activo={color === c.id} titulo={`${r.nombre} ${c.nivel + 1}`} onClick={() => elegirColor(c.id)} /> : <span key={`${r.id}-${nivel}`} />
                }))}
              </span>
            </div>
          </div>

          {/* Cómo queda */}
          <div className="flex flex-col items-center gap-3" style={{ flex: '1 1 200px', minWidth: 200 }}>
            <div style={{ padding: 18, border: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))' }}>
              <AvatarPixel avatar={avatar} size={96} placeholder title="Así se ve tu avatar" />
            </div>
            {nombre && (
              <div className="flex items-center gap-2" title="Así aparece al lado de tu nombre">
                <AvatarPixel avatar={avatar} size={24} placeholder />
                <span style={{ fontFamily: vt, fontSize: 18, color: 'hsl(var(--tx2))' }}>{nombre}</span>
              </div>
            )}
            {herr.has('animaciones') && (
              <div className="flex flex-col gap-1.5 w-full">
                <span className={`label-mono${esNueva('animaciones') ? ' avatar-nuevo' : ''}`} style={{ alignSelf: 'flex-start' }}>Animación</span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Animación">
                  {animaciones.map((a) => (
                    <button key={a.id} type="button" className="sys-tool" aria-pressed={avatar.animacion === a.id}
                      title={a.requiereCuadro2 && !avatar.cuadro2 ? `${a.detalle} Primero dibujá el cuadro 2.` : a.detalle}
                      onClick={() => { sfx.click(); marcarVista('animaciones'); cambiar((x) => ({ ...x, animacion: a.id })) }}>{a.nombre}</button>
                  ))}
                </div>
                {hayParaComprar && (
                  <Link href="/mercader" className="label-mono" style={{ color: 'hsl(var(--tx3))', textDecoration: 'underline' }}>más en el Mercader</Link>
                )}
              </div>
            )}
          </div>
        </div>

        {herr.has('plantillas') && (
          <div className="flex flex-col gap-1.5 mt-4">
            <span className={`label-mono${esNueva('plantillas') ? ' avatar-nuevo' : ''}`} style={{ alignSelf: 'flex-start' }}>Plantillas</span>
            <div className="flex flex-wrap gap-1.5">
              {PLANTILLAS_AVATAR.map((t) => (
                <button key={t.id} type="button" title={t.nombre} aria-label={`Usar la plantilla ${t.nombre}`}
                  onClick={() => { guardarPaso(); sfx.confirm(); marcarVista('plantillas'); setValor(t.p) }}
                  style={{ width: 40, height: 40, padding: 2, border: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))', cursor: 'pointer' }}>
                  <PixelArte p={t.p} w={AVATAR.w} h={AVATAR.h} />
                </button>
              ))}
            </div>
          </div>
        )}
      </Win>
    </div>
  )
}
