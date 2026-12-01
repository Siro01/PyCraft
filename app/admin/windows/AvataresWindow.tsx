'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import { sfx } from '@/lib/game/architect/sound'
import { HERRAMIENTAS_AVATAR, avatarDeEjemplo, sanearAvatar, sanearHerramientas, type AvatarDatos, type HerramientaAvatar } from '@/lib/game/avatar/avatar'
import { animacionAvatar } from '@/lib/game/avatar/animaciones'
import AvatarPixel from '@/components/game/avatar/AvatarPixel'
import { aulaLabel, type AdminAula } from '../aula-label'

// AVATARES.EXE: Mi Avatar por aula. Arriba, por aula: abrirlo o cerrarlo y
// qué herramientas se ven (lápiz y goma siempre; el resto se prende de a una
// para que lo vayan descubriendo). Abajo, los avatares del aula: el docente
// puede ocultar uno (deja de verse para los demás) o borrarlo.

interface Alumno { id: string; username: string; aula_id: string | null }

interface Props {
  aulas: AdminAula[]
  /** Aula activa del escritorio ('' = todas). */
  aulaId: string
  alumnos: Alumno[]
  /** Actualiza el aula en el estado del panel (después de guardarla). */
  onAula: (id: string, cambios: Partial<AdminAula>) => void
  ask: (o: { title: string; body: ReactNode; ok: string; danger?: boolean }) => Promise<boolean>
  say: (text: string, ok?: boolean | null) => void
}

interface FilaAvatar extends AvatarDatos { oculto: boolean }

const jersey = 'var(--font-jersey), monospace'
const vt = 'var(--font-text), monospace'

const AYUDA_MIGRACION = '¿ejecutaste la migración 021_avatares.sql?'

// /dev/admin-os usa aulas y alumnos inventados (ids cortos): ahí no se escribe en la base.
const esUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id)

export default function AvataresWindow({ aulas, aulaId, alumnos, onAula, ask, say }: Props) {
  const demo = aulas.length > 0 && aulas.every((a) => !esUuid(a.id))
  const visibles = useMemo(() => (aulaId ? aulas.filter((a) => a.id === aulaId) : aulas), [aulas, aulaId])
  const delAula = useMemo(
    () => alumnos.filter((a) => (aulaId ? a.aula_id === aulaId : true)).sort((a, b) => a.username.localeCompare(b.username)),
    [alumnos, aulaId],
  )
  const [avatares, setAvatares] = useState<Map<string, FilaAvatar>>(new Map())
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    if (demo) {
      setAvatares(new Map(delAula.filter((_, i) => i % 3 !== 2).map((a, i) => [a.id, { ...avatarDeEjemplo(i, ['quieto', 'flotar', 'chispas', 'aura'][i % 4]), oculto: i === 3 }])))
      setCargando(false)
      return
    }
    const ids = delAula.map((a) => a.id)
    if (ids.length === 0) { setAvatares(new Map()); setCargando(false); return }
    const { data, error } = await createClient().from('avatares').select('user_id, pixeles, cuadro2, animacion, oculto, updated_at').in('user_id', ids)
    if (error) say(`${error.message} — ${AYUDA_MIGRACION}`, false)
    setAvatares(new Map(((data ?? []) as (FilaAvatar & { user_id: string })[]).map((r) => [r.user_id, { ...sanearAvatar(r), oculto: r.oculto === true }])))
    setCargando(false)
  }, [delAula, demo, say])

  useEffect(() => { void cargar() }, [cargar])

  const guardarAula = async (a: AdminAula, cambios: Partial<AdminAula>, aviso: string) => {
    if (!demo) {
      const { error } = await createClient().from('aulas').update(cambios).eq('id', a.id)
      if (error) { say(`${error.message} — ${AYUDA_MIGRACION}`, false); return }
    }
    onAula(a.id, cambios)
    say(`${aviso} en ${aulaLabel(a)}`)
  }

  const abrir = (a: AdminAula) => {
    const next = a.avatar_habilitado !== true
    sfx.click()
    void guardarAula(a, { avatar_habilitado: next }, `Mi Avatar ${next ? 'abierto' : 'cerrado'}`)
  }

  const herramienta = (a: AdminAula, h: HerramientaAvatar) => {
    const set = sanearHerramientas(a.avatar_herramientas)
    const prende = !set.has(h)
    if (prende) set.add(h)
    else set.delete(h)
    sfx.click()
    const nombre = HERRAMIENTAS_AVATAR.find((x) => x.id === h)?.nombre ?? h
    void guardarAula(a, { avatar_herramientas: [...set] }, `${nombre} ${prende ? 'habilitado' : 'apagado'}`)
  }

  const ocultar = async (al: Alumno, fila: FilaAvatar) => {
    const oculto = !fila.oculto
    if (!demo) {
      const { error } = await createClient().from('avatares').update({ oculto }).eq('user_id', al.id)
      if (error) { say(error.message, false); return }
    }
    sfx.click()
    setAvatares((m) => new Map(m).set(al.id, { ...fila, oculto }))
    say(`El avatar de ${al.username} ${oculto ? 'quedó oculto para los demás' : 'se ve de nuevo'}`)
  }

  const borrar = async (al: Alumno) => {
    const ok = await ask({
      title: 'Borrar avatar',
      body: <>Se borra el dibujo de <b>{al.username}</b> de la cuenta. Si todavía lo tiene en su PC, puede volver a subirlo al abrir Mi Avatar. Para que no se vea, mejor <b>ocultarlo</b>.</>,
      ok: 'Borrar', danger: true,
    })
    if (!ok) return
    if (!demo) {
      const { error } = await createClient().from('avatares').delete().eq('user_id', al.id)
      if (error) { say(error.message, false); return }
    }
    sfx.trash()
    setAvatares((m) => { const n = new Map(m); n.delete(al.id); return n })
    say(`Avatar de ${al.username} borrado`)
  }

  const conAvatar = delAula.filter((a) => avatares.has(a.id)).length

  return (
    <div className="flex flex-col gap-4" style={{ padding: 12 }}>
      {/* Por aula: abierto/cerrado y herramientas */}
      <div className="flex flex-col" role="table" aria-label="Mi Avatar por aula">
        {visibles.map((a) => {
          const abierto = a.avatar_habilitado === true
          const set = sanearHerramientas(a.avatar_herramientas)
          return (
            <div key={a.id} role="row" className="flex flex-wrap items-center gap-2" style={{ padding: '8px 0', borderBottom: '1px solid hsl(var(--border2))' }}>
              <span role="cell" style={{ fontFamily: jersey, fontSize: 19, minWidth: 170 }}>{aulaLabel(a)}</span>
              <button role="cell" type="button" className={`sys-tool${abierto ? ' sys-tool--solid' : ''}`} aria-pressed={abierto}
                title={abierto ? 'Los alumnos de esta aula pueden dibujar su avatar' : 'Cerrado: no ven Mi Avatar'}
                onClick={() => abrir(a)}>{abierto ? 'abierto' : 'cerrado'}</button>
              <span role="cell" className="flex flex-wrap gap-1" aria-label="Herramientas" style={{ opacity: abierto ? 1 : 0.5 }}>
                {HERRAMIENTAS_AVATAR.map((h) => (
                  <button key={h.id} type="button" className="sys-tool" aria-pressed={set.has(h.id)} title={h.detalle}
                    onClick={() => herramienta(a, h.id)}>{h.nombre}</button>
                ))}
              </span>
            </div>
          )
        })}
      </div>

      {/* Los avatares */}
      <div className="flex flex-col gap-2">
        <span className="label-mono">{cargando ? 'Cargando avatares…' : `${conAvatar} de ${delAula.length} con avatar`}</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
          {delAula.map((al) => {
            const f = avatares.get(al.id)
            return (
              <div key={al.id} className="flex flex-col items-center gap-1" style={{ padding: 8, border: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))', opacity: f?.oculto ? 0.55 : 1 }}>
                <AvatarPixel avatar={f} size={48} placeholder title={f ? `Animación: ${animacionAvatar(f.animacion).nombre}` : 'Sin avatar'} />
                <span className="truncate" style={{ fontFamily: vt, fontSize: 17, maxWidth: '100%' }}>{al.username}</span>
                {f && (
                  <span className="flex gap-1">
                    <button type="button" className="sys-tool" aria-pressed={f.oculto} title={f.oculto ? 'Volver a mostrarlo' : 'Que no lo vean los demás'}
                      onClick={() => void ocultar(al, f)}>{f.oculto ? 'mostrar' : 'ocultar'}</button>
                    <button type="button" className="sys-tool" title="Borrar el dibujo" aria-label={`Borrar el avatar de ${al.username}`}
                      onClick={() => void borrar(al)}>×</button>
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
