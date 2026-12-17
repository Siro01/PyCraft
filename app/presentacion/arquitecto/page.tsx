import type { Metadata } from 'next'
import ArquitectoLibre from './ArquitectoLibre'

export const metadata: Metadata = { title: 'El Arquitecto · PyCraft BossRush' }

// Pública y sin cuenta: elegir turno, elegir el mazo de un alumno y pelear con
// el Arquitecto las veces que quieran. No guarda nada. Los mazos salen de
// public/arquitecto.json (lo exporta el docente desde /admin/presentacion).
export default function ArquitectoLibrePage() {
  return <ArquitectoLibre />
}
