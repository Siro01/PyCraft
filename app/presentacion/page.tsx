import type { Metadata } from 'next'
import PresentacionApp from '@/components/presentacion/PresentacionApp'

export const metadata: Metadata = {
  title: 'Presentación · PyCraft BossRush',
  description: 'El taller PyCraft BossRush: qué hicieron y qué aprendieron los chicos.',
}

// A esta dirección apunta el QR impreso: se puede cambiar todo lo que muestra,
// pero no la ruta, o los QR ya impresos dejan de andar.
export default function PresentacionPage() {
  return <PresentacionApp />
}
