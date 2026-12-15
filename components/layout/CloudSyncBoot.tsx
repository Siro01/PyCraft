'use client'

import { useEffect } from 'react'
import { isLocalMode } from '@/lib/local-mode'

// Arranca la carga del progreso desde la nube en CUALQUIER página (no solo en
// las que tienen Header): el Pistolero y los raids entregan premios que
// escriben la lista de compras, y tienen que hacerlo sobre la lista de la
// cuenta, no sobre lo que haya quedado en esta PC. En modo local no hace nada.
export default function CloudSyncBoot() {
  useEffect(() => {
    void import('@/lib/storage/cloud-sync').then(({ syncOnLoad }) => syncOnLoad())
    // El Arquitecto: una victoria que se ganó sin red se sube al volver.
    if (isLocalMode()) return
    const subir = () => { void import('@/lib/game/cartas/arquitecto-guardado').then(({ sincronizarVictorias }) => sincronizarVictorias()) }
    subir()
    window.addEventListener('online', subir)
    return () => window.removeEventListener('online', subir)
  }, [])
  return null
}
