'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import Win from '@/components/ui/Win'
import { Diamonds } from '@/components/ui/DiamondIcon'
import { IconBulb, IconLock } from '@/components/ui/PixelIcons'
import RodolfoImg from '@/components/game/RodolfoImg'
import { PixelGrid } from '@/components/game/items/ItemSprites'
import { runSQL } from '@/lib/game/executor/sql-runner'
import { friendlySqlError } from '@/lib/game/friendly-error'
import { sfx } from '@/lib/game/architect/sound'
import { recordSecretWin, secretDefeated } from '@/lib/storage/local-store'
import {
  BASE_CIRCO, MOTIVO_TEXTO, PREMIO_EXTRA, comparar, golpeExtra, guardarAvance, idPremioExtra, leerAvance,
  type AvanceExtra, type EjercicioExtra, type JefeExtra, type ResultadoSql,
} from '@/lib/game/extras/jefes'
import { SPRITE_EXTRA } from './sprites'

const CodeMirrorEditor = dynamic(() => import('@/components/game/CodeMirrorEditor'), {
  ssr: false,
  loading: () => <div style={{ minHeight: 120, background: 'hsl(var(--bg))' }} />,
})

// Un jefe extra del Acto III: Rodolfo explica → patio de práctica → pelea.
// La pelea se abre cuando se terminó la práctica. Nada resta: una consulta mal
// solo trae la explicación de Rodolfo. El avance se guarda en esta PC; la
// primera victoria deja diamantes en el registro de la tienda (como un jefe
// secreto), que viaja a la cuenta con el resto de la tienda.

const jersey = 'var(--font-jersey), monospace'
const texto = 'var(--font-text), monospace'
const ACENTO = '#DC143C'

type Parte = 'explica' | 'practica' | 'pelea'

export default function ExtraApp({ jefe }: { jefe: JefeExtra }) {
  const [avance, setAvance] = useState<AvanceExtra>({ practica: [], pelea: [] })
  const [parte, setParte] = useState<Parte>('explica')
  const [vencido, setVencido] = useState(false)
  const [premio, setPremio] = useState(0)
  useEffect(() => {
    const a = leerAvance(jefe.id)
    setAvance(a)
    setVencido(secretDefeated(idPremioExtra(jefe.id)))
    if (a.practica.length >= jefe.practica.length) setParte(a.pelea.length > 0 ? 'pelea' : 'practica')
  }, [jefe])

  const practicaLista = avance.practica.length >= jefe.practica.length
  const golpe = golpeExtra(jefe)
  const vida = Math.max(0, jefe.hpMax - avance.pelea.length * golpe)

  // Primero se guarda en esta PC, después se cambia la pantalla.
  const marcar = useCallback((tipo: 'practica' | 'pelea', id: string) => {
    if (avance[tipo].includes(id)) return
    const a = { ...avance, [tipo]: [...avance[tipo], id] }
    guardarAvance(jefe.id, a)
    setAvance(a)
    if (tipo === 'pelea') sfx.hit()
    if (tipo === 'pelea' && a.pelea.length >= jefe.pelea.length) {
      setPremio(recordSecretWin(idPremioExtra(jefe.id), PREMIO_EXTRA))
      setVencido(true)
      sfx.victory()
    }
  }, [avance, jefe])

  const revancha = () => {
    const a = { ...avance, pelea: [] }
    setAvance(a)
    guardarAvance(jefe.id, a)
    setPremio(0)
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Win title={`${jefe.titulo} · ${jefe.nombre.toUpperCase()}`} active bodyStyle={{ padding: '14px 16px', display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
        <div className={parte === 'pelea' && vida > 0 ? 'fiesta-latido' : undefined} style={{ border: '2px solid hsl(var(--tx))', padding: 6, background: 'hsl(var(--bg))' }}>
          <PixelGrid rows={[...SPRITE_EXTRA[jefe.id]]} size={88} title={jefe.nombre} />
        </div>
        <div style={{ flex: 1, minWidth: 240, display: 'grid', gap: 8 }}>
          <div style={{ fontFamily: jersey, fontSize: 36, lineHeight: 0.9 }}>{jefe.nombre}</div>
          <div style={{ fontFamily: texto, fontSize: 16, color: 'hsl(var(--tx2))' }}>{jefe.tema} · Extra del Acto III</div>
          <Vida actual={vida} max={jefe.hpMax} />
        </div>
      </Win>

      <div role="tablist" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Pestana on={parte === 'explica'} onClick={() => setParte('explica')}>1 · Rodolfo explica</Pestana>
        <Pestana on={parte === 'practica'} onClick={() => setParte('practica')}>2 · Práctica {avance.practica.length}/{jefe.practica.length}</Pestana>
        <Pestana on={parte === 'pelea'} onClick={() => practicaLista && setParte('pelea')} bloqueada={!practicaLista}>3 · Pelea {avance.pelea.length}/{jefe.pelea.length}</Pestana>
      </div>

      {parte === 'explica' && (
        <div style={{ display: 'grid', gap: 14 }}>
          <Rodolfo>{jefe.intro} Primero te cuento cómo se hace, después practicamos, y recién ahí peleamos.</Rodolfo>
          {jefe.explicacion.map((e, i) => <TarjetaEjemplo key={i} n={i + 1} ejemplo={e} />)}
          <div><Boton onClick={() => setParte('practica')}>Ir a practicar ▸</Boton></div>
        </div>
      )}

      {parte === 'practica' && (
        <Serie
          key="practica"
          ejercicios={jefe.practica}
          hechos={avance.practica}
          conPista
          onBien={(id) => marcar('practica', id)}
          alTerminar={
            <div style={{ display: 'grid', gap: 12 }}>
              <Rodolfo>¡Práctica terminada! Ya estás listo para pelear. En la pelea no hay huecos: escribís la consulta entera.</Rodolfo>
              <div><Boton onClick={() => setParte('pelea')}>A pelear ▸</Boton></div>
            </div>
          }
        />
      )}

      {parte === 'pelea' && practicaLista && (
        <Serie
          key={`pelea-${avance.pelea.length === 0 ? 'nueva' : 'sigue'}`}
          ejercicios={jefe.pelea}
          hechos={avance.pelea}
          conPista
          golpe={golpe}
          onBien={(id) => marcar('pelea', id)}
          alTerminar={
            <div style={{ display: 'grid', gap: 12 }}>
              <Rodolfo>{jefe.victoria}</Rodolfo>
              {premio > 0 && <div style={{ fontFamily: jersey, fontSize: 30, display: 'flex', alignItems: 'center', gap: 8 }}>Premio: <Diamonds n={premio} size={22} sign /></div>}
              {vencido && premio === 0 && <div style={{ fontFamily: texto, fontSize: 16, color: 'hsl(var(--tx2))' }}>Ya lo habías vencido: esta vez fue de práctica.</div>}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link href="/dashboard" className="os-enter" style={{ fontFamily: jersey, fontSize: 24, padding: '4px 16px', border: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))', color: 'hsl(var(--tx))' }}>Volver al mapa</Link>
                <button type="button" onClick={revancha} style={{ fontFamily: texto, fontSize: 15, background: 'none', border: 'none', color: 'hsl(var(--tx2))', textDecoration: 'underline', cursor: 'pointer' }}>Pelear de nuevo</button>
              </div>
            </div>
          }
        />
      )}
    </div>
  )
}

// ── Una serie de ejercicios (práctica o pelea) ─────────────────────────────

function Serie({ ejercicios, hechos, onBien, alTerminar, conPista = false, golpe }: {
  ejercicios: EjercicioExtra[]
  hechos: string[]
  onBien: (id: string) => void
  alTerminar: React.ReactNode
  conPista?: boolean
  /** Solo en la pelea: vida que saca cada acierto. */
  golpe?: number
}) {
  const pendiente = ejercicios.find((e) => !hechos.includes(e.id))
  if (!pendiente) return <>{alTerminar}</>
  const n = ejercicios.indexOf(pendiente) + 1
  return <Ejercicio key={pendiente.id} e={pendiente} n={n} total={ejercicios.length} conPista={conPista} golpe={golpe} onBien={() => onBien(pendiente.id)} />
}

type Estado =
  | { tipo: 'nada' }
  | { tipo: 'corriendo' }
  | { tipo: 'error'; msg: string; sugerencia?: string }
  | { tipo: 'mal'; msg: string; res: ResultadoSql }
  | { tipo: 'bien'; res: ResultadoSql }

function Ejercicio({ e, n, total, conPista, golpe, onBien }: {
  e: EjercicioExtra; n: number; total: number; conPista: boolean; golpe?: number; onBien: () => void
}) {
  const [codigo, setCodigo] = useState(e.inicial)
  const [estado, setEstado] = useState<Estado>({ tipo: 'nada' })
  const [pista, setPista] = useState(false)
  const [verTabla, setVerTabla] = useState(false)

  const correr = useCallback(async () => {
    if (!codigo.trim()) return
    setEstado({ tipo: 'corriendo' })
    const [r, esperado] = await Promise.all([runSQL(codigo, BASE_CIRCO), runSQL(e.solucion, BASE_CIRCO)])
    if (r.error) {
      const help = friendlySqlError(r.error, codigo, r.schema ?? [])
      setEstado({ tipo: 'error', msg: help.message, sugerencia: help.suggestion ?? undefined })
      sfx.denied()
      return
    }
    const res = { columns: r.columns, rows: r.rows }
    const v = comparar(res, { columns: esperado.columns, rows: esperado.rows }, e.orden)
    if (v.ok) { setEstado({ tipo: 'bien', res }); sfx.confirm() }
    else { setEstado({ tipo: 'mal', msg: MOTIVO_TEXTO[v.motivo], res }); sfx.denied() }
  }, [codigo, e])

  return (
    <Win title={golpe ? `ATAQUE ${n} DE ${total}` : `PRÁCTICA ${n} DE ${total}`} active bodyStyle={{ padding: '14px 16px', display: 'grid', gap: 12 }}
      right={conPista ? (
        <button type="button" onClick={() => setPista((p) => !p)} aria-label="Pista" title="Pista" aria-pressed={pista}
          style={{ width: 26, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer', background: 'hsl(var(--bg))', border: '1px solid hsl(var(--bg))' }}>
          <IconBulb size={16} color="hsl(var(--tx))" />
        </button>
      ) : undefined}>
      <div style={{ fontFamily: texto, fontSize: 20, fontWeight: 700, lineHeight: 1.25 }}>{e.consigna}</div>
      {pista && <div style={{ fontFamily: texto, fontSize: 16, padding: '6px 10px', border: '2px dashed hsl(var(--tx))', background: 'hsl(var(--surface2))' }}>{e.pista}</div>}
      <div style={{ border: '2px solid hsl(var(--tx))' }}>
        <CodeMirrorEditor value={codigo} onChange={setCodigo} language="sql" accentColor={ACENTO} onCtrlEnter={correr} fontSize={17} />
      </div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        {estado.tipo === 'bien'
          ? <Boton onClick={onBien}>{golpe ? `¡Golpe! −${golpe} ▸` : 'Siguiente ▸'}</Boton>
          : <Boton onClick={correr} disabled={estado.tipo === 'corriendo' || !codigo.trim()}>{golpe ? 'Atacar ▸' : 'Ejecutar ▸'}</Boton>}
        <button type="button" onClick={() => setVerTabla((v) => !v)} style={{ fontFamily: texto, fontSize: 15, background: 'none', border: 'none', color: 'hsl(var(--tx2))', textDecoration: 'underline', cursor: 'pointer' }}>
          {verTabla ? 'Esconder' : 'Ver'} la tabla artistas
        </button>
        <span style={{ fontFamily: texto, fontSize: 13, color: 'hsl(var(--tx3))' }}>Ctrl+Enter también ejecuta</span>
      </div>
      {verTabla && <TablaArtistas />}
      {estado.tipo === 'error' && <Rodolfo chico>{estado.msg}{estado.sugerencia ? ` ¿Quisiste decir ${estado.sugerencia}?` : ''}</Rodolfo>}
      {estado.tipo === 'mal' && <><Rodolfo chico>{estado.msg}</Rodolfo><Tabla res={estado.res} /></>}
      {estado.tipo === 'bien' && <><Rodolfo chico>{golpe ? '¡Le pegaste! Esa consulta es exacta.' : '¡Bien! Eso es justo lo que se pedía.'}</Rodolfo><Tabla res={estado.res} /></>}
    </Win>
  )
}

// ── Piezas ─────────────────────────────────────────────────────────────────

function TarjetaEjemplo({ n, ejemplo }: { n: number; ejemplo: { titulo: string; texto: string; codigo: string } }) {
  const [res, setRes] = useState<ResultadoSql | null>(null)
  const probar = async () => {
    const r = await runSQL(ejemplo.codigo, BASE_CIRCO)
    setRes({ columns: r.columns, rows: r.rows })
  }
  return (
    <Win title={`${n} · ${ejemplo.titulo}`} bodyStyle={{ padding: '12px 14px', display: 'grid', gap: 10 }}>
      <div style={{ fontFamily: texto, fontSize: 18, lineHeight: 1.3 }}>{ejemplo.texto}</div>
      <pre className="fiesta-codigo" style={{ fontSize: 17 }}>{ejemplo.codigo}</pre>
      <div><Boton chico onClick={probar}>Probar ▸</Boton></div>
      {res && <Tabla res={res} />}
    </Win>
  )
}

function TablaArtistas() {
  const [res, setRes] = useState<ResultadoSql | null>(null)
  useEffect(() => { void runSQL('SELECT * FROM artistas;', BASE_CIRCO).then((r) => setRes({ columns: r.columns, rows: r.rows })) }, [])
  return res ? <Tabla res={res} /> : null
}

function Tabla({ res }: { res: ResultadoSql }) {
  const filas = useMemo(() => res.rows.slice(0, 20), [res])
  if (!res.columns.length) return <div style={{ fontFamily: texto, fontSize: 15, color: 'hsl(var(--tx2))' }}>(sin filas)</div>
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', fontFamily: texto, fontSize: 16 }}>
        <thead>
          <tr>{res.columns.map((c, i) => <th key={i} style={{ textAlign: 'left', padding: '4px 12px', border: '2px solid hsl(var(--tx))', background: 'hsl(var(--tx))', color: 'hsl(var(--bg))' }}>{c}</th>)}</tr>
        </thead>
        <tbody>
          {filas.map((r, i) => <tr key={i}>{r.map((v, k) => <td key={k} style={{ padding: '3px 12px', border: '2px solid hsl(var(--border2))' }}>{v}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  )
}

function Rodolfo({ children, chico = false }: { children: React.ReactNode; chico?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
      <RodolfoImg width={chico ? 56 : 80} height={chico ? 56 : 80} alt="Rodolfo" style={{ imageRendering: 'pixelated', flexShrink: 0 }} />
      <div className="fiesta-burbuja" style={{ fontSize: chico ? 16 : 18, marginBottom: 8 }}>{children}</div>
    </div>
  )
}

function Vida({ actual, max }: { actual: number; max: number }) {
  const pct = Math.max(0, Math.min(100, (actual / max) * 100))
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{ flex: 1, height: 16, border: '2px solid hsl(var(--tx))', background: 'hsl(var(--bg))' }}>
        <div style={{ width: '100%', height: '100%', background: 'hsl(var(--accent))', transform: `scaleX(${pct / 100})`, transformOrigin: 'left', transition: 'transform 300ms steps(5)' }} />
      </div>
      <span style={{ fontFamily: jersey, fontSize: 22, minWidth: 80, textAlign: 'right' }}>{actual}/{max}</span>
    </div>
  )
}

function Pestana({ on, onClick, children, bloqueada = false }: { on: boolean; onClick: () => void; children: React.ReactNode; bloqueada?: boolean }) {
  return (
    <button type="button" role="tab" aria-selected={on} onClick={onClick} aria-disabled={bloqueada}
      title={bloqueada ? 'Se abre cuando termines la práctica' : undefined}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: jersey, fontSize: 22, padding: '3px 14px', cursor: bloqueada ? 'not-allowed' : 'pointer', border: '2px solid hsl(var(--tx))', background: on ? 'hsl(var(--tx))' : 'hsl(var(--surface))', color: on ? 'hsl(var(--bg))' : 'hsl(var(--tx))', opacity: bloqueada ? 0.55 : 1 }}>
      {bloqueada && <IconLock size={12} color="hsl(var(--tx))" />}
      {children}
    </button>
  )
}

function Boton({ children, onClick, disabled, chico = false }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; chico?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="os-enter"
      style={{ fontFamily: jersey, fontSize: chico ? 20 : 26, padding: chico ? '2px 14px' : '4px 18px', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1, background: 'hsl(var(--accent))', color: 'var(--on-accent)', border: '2px solid hsl(var(--tx))', boxShadow: '3px 3px 0 hsl(var(--tx) / 0.25)' }}>
      {children}
    </button>
  )
}
