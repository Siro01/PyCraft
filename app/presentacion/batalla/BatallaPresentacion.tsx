'use client'

import { useState } from 'react'
import Win from '@/components/ui/Win'
import ArquitectoCartas, { FondoArquitecto } from '@/components/game/arquitecto/ArquitectoCartas'
import { getBossById } from '@/lib/game/bosses'
import { mazoPublicado } from '@/lib/game/cartas/arquitecto'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'
import { sfx } from '@/lib/game/architect/sound'

// ─── La batalla final de la presentación ────────────────────────────────────
// En el proyector: el docente elige el aula y el mazo de un alumno, y el alumno
// pelea la batalla entera (invocar con código + duelo) con la cara del
// Arquitecto de fondo. Es la pantalla de los chicos en modo prueba: no guarda.

export interface MazoBatalla { key: string; alias: string; titulo: string; foto: FotoPublicada }
export interface AulaBatalla { id: string; nombre: string; turno: string; mazos: MazoBatalla[] }

const jersey = 'var(--font-jersey), monospace'

export default function BatallaPresentacion({ aulas }: { aulas: AulaBatalla[] }) {
  const boss = getBossById('el-arquitecto')!
  const [aulaId, setAulaId] = useState<string | null>(aulas.length === 1 ? aulas[0].id : null)
  const [mazo, setMazo] = useState<MazoBatalla | null>(null)
  const [partida, setPartida] = useState(0)
  const aula = aulas.find((a) => a.id === aulaId) ?? null

  return (
    <div className="min-h-screen" style={{ background: 'hsl(var(--bg))', color: 'hsl(var(--tx))' }}>
      <main className="relative mx-auto w-full px-4 py-6" style={{ maxWidth: 1240 }}>
        {mazo ? (
          <ArquitectoCartas
            key={`${mazo.key}-${partida}`}
            boss={boss}
            initialHp={boss.hpMax}
            initialDefeated={false}
            foto={mazo.foto}
            golpe1Hecho={false}
            sandbox
            fondo
            salida={{ label: 'otro mazo', onClick: () => { sfx.close(); setMazo(null) } }}
          />
        ) : (
          <>
            <FondoArquitecto integridad={1} vivo golpe={false} />
            <div className="relative" style={{ zIndex: 1, maxWidth: 760, margin: '6vh auto 0' }}>
              <Win active title="BATALLA_FINAL.EXE" bodyStyle={{ padding: '24px 24px 28px' }}>
                <h1 style={{ fontFamily: jersey, fontSize: 'clamp(2.4rem, 5vw, 3.4rem)', fontWeight: 400, lineHeight: 1, margin: '0 0 18px' }}>
                  {aula ? '¿Quién pelea?' : 'Elegí el aula'}
                </h1>

                <div role="group" aria-label="Aula" className="flex gap-2" style={{ flexWrap: 'wrap', marginBottom: aula ? 20 : 0 }}>
                  {aulas.map((a) => (
                    <button key={a.id} type="button" aria-pressed={a.id === aulaId}
                      className={`sys-tool${a.id === aulaId ? ' sys-tool--solid' : ''}`} style={{ fontSize: 16, padding: '6px 12px' }}
                      onClick={() => { sfx.tab(); setAulaId(a.id) }}>
                      {a.nombre}{a.turno ? ` · ${a.turno}` : ''}
                    </button>
                  ))}
                </div>

                {aula && (aula.mazos.length === 0 ? (
                  <p style={{ fontSize: 20, color: 'hsl(var(--tx2))' }}>Nadie de esta aula publicó su mazo todavía.</p>
                ) : (
                  <ul className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
                    {aula.mazos.map((m) => {
                      const ok = !!mazoPublicado(m.foto)
                      return (
                        <li key={m.key}>
                          <button type="button" disabled={!ok}
                            title={ok ? undefined : 'Este mazo no cumple las reglas'}
                            onClick={() => { sfx.confirm(); setMazo(m); setPartida((n) => n + 1) }}
                            className="w-full text-left"
                            style={{
                              padding: '10px 12px', border: '2px solid hsl(var(--tx))', background: 'hsl(var(--surface))',
                              boxShadow: '3px 3px 0 hsl(var(--tx))', cursor: ok ? 'pointer' : 'not-allowed', opacity: ok ? 1 : 0.45,
                            }}>
                            <span style={{ display: 'block', fontFamily: jersey, fontSize: 28, lineHeight: 1 }}>{m.alias}</span>
                            {m.titulo && <span style={{ display: 'block', fontSize: 15, color: 'hsl(var(--tx2))', marginTop: 4 }}>{m.titulo}</span>}
                          </button>
                        </li>
                      )
                    })}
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
