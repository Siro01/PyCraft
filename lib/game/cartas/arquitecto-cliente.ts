'use client'

// ─── El Arquitecto con cartas: el Python del golpe 1 ────────────────────────
// (El guardado del progreso está en arquitecto-guardado.ts.)

import { getSqlJs } from '@/lib/game/executor/sql-runner'
import { runPython } from '@/lib/game/executor/pyodide-runner'
import { emparejarCartas } from './mazo'
import { inyectarReglas } from './puente'
import {
  SONDA_INVOCAR, leerSondaInvocar, preludioInvocar, revisarInvocar, sqlCartasDesdeFoto,
  type EstadoCarta, type RevisionInvocar, type SondaInvocar,
} from './arquitecto'
import type { FotoPublicada } from './area-store'

/** reino.db para Python, armado con las cartas de la foto publicada. */
export async function reinoDesdeFoto(foto: Pick<FotoPublicada, 'columnas' | 'filas'>): Promise<Uint8Array> {
  const SQL = await getSqlJs()
  const db = new SQL.Database()
  try {
    for (const st of sqlCartasDesdeFoto(foto)) {
      try { db.run(st) } catch { /* una fila rara no frena el resto */ }
    }
    inyectarReglas(db)
    emparejarCartas(db)
    return db.export()
  } finally {
    db.close()
  }
}

/** ¿La carta() guardada en AreaTrabajo anda? (corre en silencio, con freno). */
export async function probarCartaGuardada(codigo: string, reino: Uint8Array): Promise<EstadoCarta> {
  try {
    const r = await runPython('', { preludio: preludioInvocar(codigo), reino, sonda: SONDA_INVOCAR })
    return leerSondaInvocar(r.sonda)?.estado ?? 'error'
  } catch {
    return 'error'
  }
}

export interface ResultadoInvocar {
  output: string
  error: string | null
  sonda: SondaInvocar | null
  revision: RevisionInvocar
}

/** Corre el código del golpe 1 (con la carta() guardada o la de repuesto) y lo revisa. */
export async function ejecutarInvocar(code: string, codigoGuardado: string, reino: Uint8Array): Promise<ResultadoInvocar> {
  const r = await runPython(code, { preludio: preludioInvocar(codigoGuardado), reino, sonda: SONDA_INVOCAR })
  const sonda = leerSondaInvocar(r.sonda)
  const revision: RevisionInvocar = r.error ? { ok: false, motivo: '' } : revisarInvocar(code, r.output, sonda)
  return { output: r.output, error: r.error, sonda, revision }
}
