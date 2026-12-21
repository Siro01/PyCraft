'use client'

import { useEffect, useState } from 'react'
import FiestaAlumno from './FiestaAlumno'
import FiestaHost from './FiestaHost'
import { avatarDeEjemplo } from '@/lib/game/avatar/avatar'

// La Fiesta sin cuenta (/dev/fiesta, o el modo local): las pestañas del mismo
// navegador se hablan entre sí. Una pestaña con ?rol=docente hace de proyector
// (con ?bots=1 se pueden sumar chicos de mentira) y cada pestaña sin rol es un
// alumno distinto.

export default function FiestaPrueba({ rol, bots }: { rol: 'docente' | 'alumno'; bots: boolean }) {
  const [yo, setYo] = useState<{ uid: string; n: number } | null>(null)
  useEffect(() => {
    let uid = sessionStorage.getItem('pysql:fiesta-dev-uid')
    if (!uid) { uid = `pc-${Math.random().toString(36).slice(2, 8)}`; sessionStorage.setItem('pysql:fiesta-dev-uid', uid) }
    setYo({ uid, n: parseInt(uid.slice(3), 36) % 12 })
  }, [])
  if (rol === 'docente') return <FiestaHost aulas={null} bots={bots} />
  if (!yo) return null
  return <FiestaAlumno aulaId={null} uid={yo.uid} avatarFijo={avatarDeEjemplo(yo.n)} />
}
