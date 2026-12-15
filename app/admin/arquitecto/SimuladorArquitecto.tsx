'use client'

import { useEffect, useMemo, useState } from 'react'
import Win from '@/components/ui/Win'
import ArquitectoCartas from '@/components/game/arquitecto/ArquitectoCartas'
import { getBossById } from '@/lib/game/bosses'
import { mazoPublicado, vidaTrasGolpe1 } from '@/lib/game/cartas/arquitecto'
import { fotoPublicadaLocal, usuarioActual, type FotoPublicada } from '@/lib/game/cartas/area-store'
import { sfx } from '@/lib/game/architect/sound'

// ─── Simulador de la batalla final (docente) ────────────────────────────────
// Elegís un mazo (el tuyo o uno publicado de un alumno, filtrado por turno) y
// jugás la pelea entera del Arquitecto: golpe 1 con código + duelo. Es la misma
// pantalla que ven los chicos, en modo prueba: no guarda nada en ninguna cuenta.

export interface MazoSimulador {
  key: string
  alias: string
  titulo: string
  /** 'mañana' | 'tarde' | 'docente' | 'test' | 'sin aula' | otro turno */
  turno: string
  aula: string
  completado: boolean
  foto: FotoPublicada
}

type Filtro = 'todos' | 'mañana' | 'tarde'
const FILTROS: { id: Filtro; label: string }[] = [{ id: 'todos', label: 'Todos' }, { id: 'mañana', label: 'Mañana' }, { id: 'tarde', label: 'Tarde' }]
const jersey = 'var(--font-jersey), monospace'

export default function SimuladorArquitecto({ mazos: mazosCuenta, tengoMazo }: { mazos: MazoSimulador[]; tengoMazo: boolean }) {
  const boss = getBossById('el-arquitecto')!
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [mazos, setMazos] = useState(mazosCuenta)
  const [elegido, setElegido] = useState<MazoSimulador | null>(null)
  const [enDuelo, setEnDuelo] = useState(false)
  const [partida, setPartida] = useState(0)

  // Mi mazo publicado solo en este navegador (se publicó sin red): también vale.
  useEffect(() => {
    if (tengoMazo) return
    void usuarioActual().then((uid) => {
      const local = fotoPublicadaLocal(uid)
      if (local) setMazos((m) => [{ key: 'yo-local', alias: 'Mi mazo', titulo: local.titulo || 'Sin título', turno: 'docente', aula: '', completado: false, foto: local }, ...m])
    })
  }, [tengoMazo])

  const visibles = useMemo(() => mazos.filter((m) => filtro === 'todos' || m.turno === 'docente' || m.turno === filtro), [mazos, filtro])
  const mio = mazos.some((m) => m.turno === 'docente')

  if (elegido) {
    return (
      <ArquitectoCartas
        key={`${elegido.key}-${partida}`}
        boss={boss}
        initialHp={enDuelo ? vidaTrasGolpe1(boss.hpMax, boss.hpMax) : boss.hpMax}
        initialDefeated={false}
        foto={elegido.foto}
        golpe1Hecho={enDuelo}
        sandbox
        testMode
        salida={{ label: 'elegir otro mazo', onClick: () => { sfx.close(); setElegido(null) } }}
      />
    )
  }

  const jugar = (m: MazoSimulador) => { sfx.confirm(); setElegido(m); setPartida((n) => n + 1) }

  return (
    <Win title="ARQUITECTO.EXE · SIMULADOR" active bodyStyle={{ padding: 16 }}>
      <p className="label-mono" style={{ marginBottom: 12 }}>La batalla final tal como la ven los chicos. No guarda nada.</p>

      <div className="flex items-center gap-2" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        <span role="group" aria-label="Turno" className="flex gap-1">
          {FILTROS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filtro === f.id} className={`sys-tool${filtro === f.id ? ' sys-tool--solid' : ''}`}
              onClick={() => { sfx.tab(); setFiltro(f.id) }}>
              {f.label}
            </button>
          ))}
        </span>
        <span style={{ flex: 1 }} />
        <label className="flex items-center gap-2" title="Saltea el golpe 1 (invocar con código) y arranca en el duelo de cartas">
          <input type="checkbox" checked={enDuelo} onChange={(e) => setEnDuelo(e.target.checked)} />
          <span>empezar en el duelo</span>
        </label>
      </div>

      {!mio && (
        <p style={{ marginBottom: 10 }}>
          Para probar con tu mazo, armalo y publicalo en <a href="/area-trabajo" style={{ textDecoration: 'underline' }}>AreaTrabajo</a>.
        </p>
      )}

      {visibles.length === 0 ? (
        <p>No hay mazos publicados {filtro === 'todos' ? 'todavía' : `en el turno ${filtro}`}.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16 }}>
          <thead>
            <tr className="label-mono" style={{ textAlign: 'left', borderBottom: '2px solid hsl(var(--tx))' }}>
              <th>Mazo</th><th>Título</th><th>Aula</th><th>Reglas</th><th />
            </tr>
          </thead>
          <tbody>
            {visibles.map((m) => {
              const ok = !!mazoPublicado(m.foto)
              return (
                <tr key={m.key} style={{ borderBottom: '1px solid hsl(var(--tx3))' }}>
                  <td style={{ fontFamily: m.turno === 'docente' ? jersey : undefined, fontSize: m.turno === 'docente' ? 20 : undefined }}>
                    {m.alias}{m.completado ? <span style={{ color: 'hsl(var(--tx3))' }}> · completado</span> : null}
                  </td>
                  <td>{m.titulo}</td>
                  <td>{m.aula}{m.turno !== 'docente' && m.turno !== 'test' && m.aula ? ` · ${m.turno}` : ''}</td>
                  <td title={ok ? 'Cumple las reglas' : 'No cumple las reglas: el alumno vería la puerta'}>{ok ? 'sí' : 'no'}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="sys-tool sys-tool--solid" onClick={() => jugar(m)}>jugar ▸</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Win>
  )
}
