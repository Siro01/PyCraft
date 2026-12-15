import { notFound } from 'next/navigation'
import Header from '@/components/layout/Header'
import ArquitectoCartas from '@/components/game/arquitecto/ArquitectoCartas'
import { getBossById } from '@/lib/game/bosses'
import { mazoCpu } from '@/lib/game/cartas/cpu'
import { filaDeCarta } from '@/lib/game/cartas/reglas'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'

// ─────────────────────────────────────────────────────────────────────────
// PÁGINA DE PRUEBA — solo en desarrollo. El Arquitecto con cartas sin cuenta:
// no guarda nada. ?caso=sin (sin mazo publicado) · ?caso=roto (carta() con
// error) · ?caso=sincarta (sin carta()) · ?duelo=1 (golpe 1 ya hecho).
// ─────────────────────────────────────────────────────────────────────────

const CODIGO_OK = `def carta(fila):
    barra = "#" * fila["poder"]
    return f"| {fila['nombre']} {barra}"

print("esto no se tiene que ver")
`
const CODIGO_ROTO = `def carta(fila):
    return fila["nombre"] + fila["poder"]
`

export default async function ArquitectoDevPage({ searchParams }: { searchParams: Promise<{ caso?: string; duelo?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { caso, duelo } = await searchParams
  const boss = getBossById('el-arquitecto')!
  const mazo = mazoCpu('jefe')
  const foto: FotoPublicada | null = caso === 'sin' ? null : {
    titulo: 'Mazo de prueba', lema: '', alias: 'Prueba', equipo: null,
    columnas: ['id', 'nombre', 'tipo', 'poder', 'rareza', 'color'],
    filas: mazo.cartas.map(filaDeCarta),
    orden_ids: mazo.cartas.map((c) => c.id),
    python_code: caso === 'roto' ? CODIGO_ROTO : caso === 'sincarta' ? 'print("hola")' : CODIGO_OK,
    textos_carta: {},
    disenos: { frente: mazo.arte, reverso: null, volteo: { estilo: 'giro', chispa: null, velocidad: 'normal' } },
    publicado_at: new Date().toISOString(),
  } as FotoPublicada
  return (
    <div className="min-h-screen flex flex-col desk-theme">
      <Header />
      <main className="flex-1 mx-auto w-full px-4 py-5" style={{ maxWidth: 1180 }}>
        <ArquitectoCartas
          key={`${caso}-${duelo}`}
          boss={boss}
          initialHp={duelo ? 325 : boss.hpMax}
          initialDefeated={false}
          foto={foto}
          golpe1Hecho={!!duelo}
          sandbox
          testMode
        />
      </main>
    </div>
  )
}
