'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import SecretCanvas from '@/components/game/secret/SecretCanvas'
import { SECRET_BOSSES } from '@/lib/game/secret/bosses'
import type { JefeMapa } from '@/lib/game/presentacion'

// ─── Los jefes secretos, de a uno ───────────────────────────────────────────
// Cuatro recuadros en fila. Por turno, uno crece hasta ocupar la escena, muestra
// el dibujo del jefe (en su color de fósforo, como en su arena) y se sella con
// una X si alguien lo venció o con un ? si quedó pendiente. Después vuelve a su
// lugar con la marca puesta, y sigue el próximo. Lento a propósito.

const T = {
  inicio: 900,
  crece: 1000, // lo que tarda en agrandarse (y en volver)
  sello: 2600, // desde que terminó de crecer hasta que aparece la marca
  mira: 3000, // lo que queda grande con la marca puesta
  quieto: 3500, // al final, los cuatro chicos con su marca
}
const POR_JEFE = T.crece + T.sello + T.mira + T.crece

export function duracionSecretos(n: number) {
  return T.inicio + n * POR_JEFE + T.quieto
}

type Fase = 'antes' | 'grande' | 'despues'

export default function JefesSecretos({ jefes, reduced }: { jefes: JefeMapa[]; reduced: boolean }) {
  const [t, setT] = useState(reduced ? Number.MAX_SAFE_INTEGER : 0)
  useEffect(() => {
    if (reduced) return
    const t0 = performance.now()
    const id = setInterval(() => setT(performance.now() - t0), 50)
    return () => clearInterval(id)
  }, [reduced])

  const n = jefes.length
  const ancho = 100 / n
  // Mientras uno está grande, los otros se apagan para que no se asomen por detrás.
  const k = Math.floor((t - T.inicio) / POR_JEFE)
  const hayGrande = t >= T.inicio && k < n && (t - T.inicio) % POR_JEFE < POR_JEFE - T.crece

  return (
    <div style={{ position: 'relative', width: 'min(1100px, 94vw)', height: 'min(66vh, 600px)' }}>
      {jefes.map((j, i) => {
        const b = SECRET_BOSSES.find((s) => s.id === j.id)
        if (!b) return null
        const a = T.inicio + i * POR_JEFE
        const fase: Fase = t < a ? 'antes' : t < a + POR_JEFE - T.crece ? 'grande' : 'despues'
        const grande = fase === 'grande'
        const conDibujo = grande && t >= a + T.crece * 0.8
        const sellado = t >= a + T.crece + T.sello
        const vencido = (j.vencidos ?? 0) > 0
        const marca = vencido ? 'X' : '?'
        const leyenda = j.vencidos === null ? '' : vencido ? `vencido por ${j.vencidos} ${j.vencidos === 1 ? 'alumno' : 'alumnos'}` : 'nadie lo venció todavía'

        const lugar: CSSProperties = grande
          ? { left: '12%', top: '0%', width: '76%', height: '100%', zIndex: 2 }
          : { left: `calc(${i * ancho}% + 1.2%)`, top: '30%', width: `calc(${ancho}% - 2.4%)`, height: '40%', zIndex: 1 }

        return (
          <div
            key={j.id}
            style={{
              position: 'absolute', ...lugar,
              transition: reduced ? 'none' : `left ${T.crece}ms cubic-bezier(.65,0,.35,1), top ${T.crece}ms cubic-bezier(.65,0,.35,1), width ${T.crece}ms cubic-bezier(.65,0,.35,1), height ${T.crece}ms cubic-bezier(.65,0,.35,1), opacity 600ms ease`,
              border: '2px solid hsl(var(--tx))', background: 'hsl(var(--bg))',
              boxShadow: '6px 6px 0 hsl(var(--tx) / 0.22)', overflow: 'hidden',
              opacity: hayGrande && !grande ? 0.12 : fase === 'antes' ? 0.55 : 1,
            }}
          >
            {/* Barra rayada, como las ventanas de PyCraft OS */}
            <div style={{ height: 22, borderBottom: '2px solid hsl(var(--tx))', display: 'flex', alignItems: 'center', padding: '0 8px', fontFamily: 'var(--font-mono), monospace', fontSize: 12, color: 'hsl(var(--tx2))', background: 'repeating-linear-gradient(0deg, hsl(var(--tx) / 0.14) 0 2px, transparent 2px 4px)' }}>
              <span style={{ background: 'hsl(var(--bg))', padding: '0 6px' }}>JEFE SECRETO {String(i + 1).padStart(2, '0')}</span>
            </div>

            {conDibujo ? (
              <div className="pres-aparece" style={{ display: 'flex', gap: 'clamp(14px, 3vw, 36px)', alignItems: 'center', height: 'calc(100% - 22px)', padding: 'clamp(12px, 2.4vw, 28px)' }}>
                <div style={{ height: '100%', aspectRatio: '64 / 80', maxWidth: '44%', flexShrink: 0, display: 'flex', alignItems: 'center' }}>
                  <SecretCanvas art={b.art} color={b.color} label={b.name} tickMs={180} />
                </div>
                <div style={{ textAlign: 'left', minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 'clamp(0.8rem, 1.5vw, 1.1rem)', color: 'hsl(var(--tx3))', letterSpacing: '0.08em' }}>{b.title}</div>
                  <div style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: 'clamp(2.4rem, 6vw, 4.6rem)', lineHeight: 0.95, color: 'hsl(var(--tx))', margin: '4px 0 8px' }}>{b.name}</div>
                  <div style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 'clamp(0.95rem, 1.8vw, 1.3rem)', color: 'hsl(var(--tx2))' }}>{b.epithet}</div>
                  {sellado && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 'clamp(12px, 3vh, 28px)' }}>
                      <span className="pres-sello" style={{ ...selloStyle(vencido), fontSize: 'clamp(4rem, 10vw, 7.5rem)', width: '1.1em', height: '1.1em' }}>{marca}</span>
                      {leyenda && <span className="pres-aparece" style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 'clamp(0.95rem, 1.8vw, 1.3rem)', color: 'hsl(var(--tx2))', animationDelay: '400ms' }}>{leyenda}</span>}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, height: 'calc(100% - 22px)', padding: 10 }}>
                <span style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: 'clamp(1.3rem, 2.6vw, 2rem)', lineHeight: 1, color: 'hsl(var(--tx))', textAlign: 'center' }}>{b.name}</span>
                <span style={{ ...selloStyle(vencido), fontSize: 'clamp(2.2rem, 5vw, 3.6rem)', width: '1.15em', height: '1.15em', visibility: fase === 'despues' ? 'visible' : 'hidden' }}>{marca}</span>
              </div>
            )}
          </div>
        )
      })}
      <p className="sr-only">
        Jefes secretos: {jefes.map((j) => {
          const b = SECRET_BOSSES.find((s) => s.id === j.id)
          return `${b?.name}: ${(j.vencidos ?? 0) > 0 ? 'vencido' : 'pendiente'}`
        }).join('; ')}.
      </p>
    </div>
  )
}

/** La marca: X (vencido) en el color de acento, ? (pendiente) en gris, en un recuadro. */
function selloStyle(vencido: boolean): CSSProperties {
  return {
    fontFamily: 'var(--font-jersey), monospace', lineHeight: 1,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    color: vencido ? 'hsl(var(--accent))' : 'hsl(var(--tx3))',
    border: `2px solid ${vencido ? 'hsl(var(--accent))' : 'hsl(var(--tx3))'}`,
  }
}
