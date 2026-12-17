'use client'

import { useEffect, useState } from 'react'
import Win from '@/components/ui/Win'
import ArquitectoCartas, { FondoArquitecto } from '@/components/game/arquitecto/ArquitectoCartas'
import FinaleFlow from '@/components/game/architect/FinaleFlow'
import { getBossById } from '@/lib/game/bosses'
import { leerArchivoArquitecto, TURNOS_LIBRE, type MazoLibre, type TurnoLibre } from '@/lib/game/cartas/arquitecto-libre'
import { sfx } from '@/lib/game/architect/sound'

// ─── El Arquitecto libre ────────────────────────────────────────────────────
// 1. Turno (mañana o tarde).  2. El mazo de un alumno (solo alias).
// 3. La pelea entera, como en el juego, con la cara del Arquitecto de fondo.
// 4. Si gana: el final con el bug y el gato, sin cuestionario, y de vuelta a
//    pelear o a elegir otro mazo. Nada se guarda: no hay cuenta.

const jersey = 'var(--font-jersey), monospace'
type Paso = 'elegir' | 'pelea' | 'final'

export default function ArquitectoLibre() {
  const boss = getBossById('el-arquitecto')!
  const [mazos, setMazos] = useState<Record<TurnoLibre, MazoLibre[]> | null>(null)
  const [turno, setTurno] = useState<TurnoLibre | null>(null)
  const [mazo, setMazo] = useState<MazoLibre | null>(null)
  const [paso, setPaso] = useState<Paso>('elegir')
  const [partida, setPartida] = useState(0)

  useEffect(() => {
    fetch('/arquitecto.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMazos(leerArchivoArquitecto(d)))
      .catch(() => setMazos(leerArchivoArquitecto(null)))
  }, [])

  const pelear = (m: MazoLibre) => { setMazo(m); setPartida((n) => n + 1); setPaso('pelea') }
  const otroMazo = () => { setMazo(null); setPaso('elegir') }

  if (paso === 'final' && mazo) {
    return <FinaleFlow libre={{ onOtraVez: () => pelear(mazo), onOtroMazo: otroMazo }} />
  }

  return (
    <div className="min-h-screen" style={{ background: 'hsl(var(--bg))', color: 'hsl(var(--tx))' }}>
      <main className="relative mx-auto w-full px-4 py-6" style={{ maxWidth: 1240 }}>
        {paso === 'pelea' && mazo ? (
          <ArquitectoCartas
            key={`${mazo.key}-${partida}`}
            boss={boss}
            initialHp={boss.hpMax}
            initialDefeated={false}
            foto={mazo.foto}
            golpe1Hecho={false}
            sandbox
            fondo
            salida={{ label: 'otro mazo', onClick: () => { sfx.close(); otroMazo() } }}
            onVictoria={() => setPaso('final')}
          />
        ) : (
          <>
            <FondoArquitecto integridad={1} vivo golpe={false} />
            <div className="relative" style={{ zIndex: 1, maxWidth: 760, margin: '6vh auto 0' }}>
              <Win active title="EL_ARQUITECTO.EXE" bodyStyle={{ padding: '24px 24px 28px' }}>
                <h1 style={{ fontFamily: jersey, fontSize: 'clamp(2.4rem, 5vw, 3.4rem)', fontWeight: 400, lineHeight: 1, margin: '0 0 18px' }}>
                  {turno ? '¿Con qué mazo peleás?' : 'Elegí tu turno'}
                </h1>

                <div role="group" aria-label="Turno" className="flex gap-2" style={{ flexWrap: 'wrap', marginBottom: turno ? 20 : 0 }}>
                  {TURNOS_LIBRE.map((t) => (
                    <button key={t} type="button" aria-pressed={t === turno}
                      className={`sys-tool${t === turno ? ' sys-tool--solid' : ''}`} style={{ fontSize: 20, padding: '8px 16px' }}
                      onClick={() => { sfx.tab(); setTurno(t) }}>
                      Turno {t}
                    </button>
                  ))}
                </div>

                {!mazos ? (
                  <p style={{ fontSize: 18, color: 'hsl(var(--tx2))', marginTop: 16 }}>Cargando mazos…</p>
                ) : turno && (mazos[turno].length === 0 ? (
                  <p style={{ fontSize: 20, color: 'hsl(var(--tx2))' }}>Todavía no hay mazos de este turno.</p>
                ) : (
                  <ul className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
                    {mazos[turno].map((m) => (
                      <li key={m.key}>
                        <button type="button" onClick={() => { sfx.confirm(); pelear(m) }} className="w-full text-left"
                          style={{ padding: '10px 12px', border: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))', boxShadow: '3px 3px 0 hsl(var(--tx))', cursor: 'pointer' }}>
                          <span style={{ display: 'block', fontFamily: jersey, fontSize: 28, lineHeight: 1 }}>{m.alias}</span>
                          {m.titulo && <span style={{ display: 'block', fontSize: 15, color: 'hsl(var(--tx2))', marginTop: 4 }}>{m.titulo}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                ))}
              </Win>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
