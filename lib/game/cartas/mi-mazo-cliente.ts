'use client'

// ─── Mi mazo: leer la cuenta y bajar el archivo ─────────────────────────────
// Solo lectura: acá no se escribe nada en la cuenta del alumno.

import { isLocalMode } from '@/lib/local-mode'
import { armarMiMazo, armarPy, nombreArchivo, type MiMazo, type ProyectoGuardado } from './mi-mazo'
import type { FotoPublicada } from './area-store'
import type { Fila } from './reglas'

/** El mazo de la cuenta abierta en este navegador, o null si no hay nadie. */
export async function cargarMiMazo(): Promise<{ usuario: string; mazo: MiMazo } | null> {
  if (isLocalMode()) return null
  const { createClient } = await import('@/lib/supabase/client')
  const sb = createClient()
  // getSession lee este navegador: sin sesión no hace falta la red.
  const { data: { session } } = await sb.auth.getSession()
  const uid = session?.user.id
  if (!uid) return null
  const [perfil, proyecto] = await Promise.all([
    sb.from('profiles').select('username').eq('id', uid).maybeSingle(),
    sb.from('area_proyectos').select('titulo, lema, alias, python_code, disenos, publicado, publicado_snapshot').eq('user_id', uid).maybeSingle(),
  ])
  if (perfil.error) throw perfil.error
  if (proyecto.error) throw proyecto.error
  const p = (proyecto.data ?? null) as ProyectoGuardado | null
  let mazo = armarMiMazo(p, [])
  // El reino se lee solo si lo publicado no alcanza (sql.js pesa).
  if (mazo.origen === 'prestado') mazo = armarMiMazo(p, await cartasDelReino(uid))
  return { usuario: (perfil.data as { username?: string } | null)?.username ?? '', mazo }
}

async function cartasDelReino(uid: string): Promise<Fila[]> {
  const { createClient } = await import('@/lib/supabase/client')
  const { data, error } = await createClient().from('sql_journal')
    .select('statement, source, created_at').eq('user_id', uid).order('id', { ascending: true }).limit(5000)
  if (error) throw error
  if (!data?.length) return []
  const [{ activeEntries }, { openReino }, { leerTablaCartas }] = await Promise.all([
    import('@/lib/game/reino-store'), import('@/lib/game/reino-engine'), import('./mazo'),
  ])
  const db = await openReino(activeEntries(data as never))
  try { return leerTablaCartas(db)?.filas ?? [] } finally { db.close() }
}

export async function entrar(usuario: string, clave: string): Promise<string | null> {
  if (isLocalMode()) return 'En modo local no hay cuentas.'
  try {
    const [{ createClient }, { usernameToEmail }] = await Promise.all([import('@/lib/supabase/client'), import('@/lib/auth/username-email')])
    const { error } = await createClient().auth.signInWithPassword({ email: usernameToEmail(usuario), password: clave })
    if (!error) return null
    return error.status === 400 ? 'Usuario o contraseña incorrectos.' : 'No se pudo entrar. Esperá un ratito y probá de nuevo.'
  } catch {
    return 'No hay conexión. Probá de nuevo.'
  }
}

/** Cierra la cuenta solo en este aparato. */
export async function salir(): Promise<void> {
  const { createClient } = await import('@/lib/supabase/client')
  await createClient().auth.signOut({ scope: 'local' })
}

/** Arma el juego y lo baja. Devuelve el nombre del archivo. */
export async function descargarPy(foto: FotoPublicada): Promise<string> {
  const r = await fetch('/juego/motor.py', { cache: 'no-store' })
  if (!r.ok) throw new Error(`motor.py: ${r.status}`)
  const nombre = nombreArchivo(foto.titulo)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([armarPy(foto, await r.text())], { type: 'text/x-python;charset=utf-8' }))
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
  return nombre
}
