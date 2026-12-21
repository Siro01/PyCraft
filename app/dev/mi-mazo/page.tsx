import { notFound } from 'next/navigation'
import MiMazoApp from '@/app/presentacion/mi-mazo/MiMazoApp'
import { mazoCpu } from '@/lib/game/cartas/cpu'
import { armarMiMazo } from '@/lib/game/cartas/mi-mazo'
import { DISENOS_VACIOS } from '@/lib/game/cartas/paleta'
import { filaDeCarta } from '@/lib/game/cartas/reglas'

// PÁGINA DE PRUEBA — solo en desarrollo. "Mi mazo" ya adentro, con un mazo de
// ejemplo y sin cuenta. ?caso=completado · ?caso=prestado
export default async function MiMazoDevPage({ searchParams }: { searchParams: Promise<{ caso?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { caso } = await searchParams
  const m = mazoCpu('jefe')
  const filas = m.cartas.map(filaDeCarta)
  const mazo = caso === 'prestado' ? armarMiMazo(null, []) : caso === 'completado' ? armarMiMazo({ titulo: 'Los Astros' }, filas.slice(0, 3)) : armarMiMazo({
    publicado: true,
    publicado_snapshot: {
      titulo: 'Los Astros', lema: 'Brillan aunque pierdan', alias: 'Prueba', equipo: null,
      columnas: ['id', 'nombre', 'tipo', 'poder', 'rareza', 'color'], filas, orden_ids: [], textos_carta: {},
      python_code: 'def carta(fila):\n    return f"| {fila[\'nombre\']} | poder {fila[\'poder\']}"\n\nfor fila in mi_reino("SELECT * FROM cartas"):\n    print(carta(fila))\n',
      disenos: { ...DISENOS_VACIOS, frente: m.arte }, publicado_at: '',
    },
  }, [])
  return <MiMazoApp prueba={{ usuario: 'prueba', mazo }} />
}
