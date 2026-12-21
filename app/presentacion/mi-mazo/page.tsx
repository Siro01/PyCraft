import type { Metadata } from 'next'
import MiMazoApp from './MiMazoApp'

export const metadata: Metadata = {
  title: 'Mi mazo · PyCraft BossRush',
  description: 'Entrá con tu usuario, jugá con tu mazo o llevátelo en un archivo de Python.',
}

// Desde el QR: el alumno entra con su cuenta y se lleva su mazo. Pública (el
// formulario está acá mismo) y de solo lectura: no guarda nada en la cuenta.
export default function MiMazoPage() {
  return <MiMazoApp />
}
