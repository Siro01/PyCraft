'use client'

import { useState } from 'react'
import Win from '@/components/ui/Win'
import { fechaLarga, type DatosPresentacion } from '@/lib/game/presentacion'
import type { ArchivoArquitecto } from '@/lib/game/cartas/arquitecto-libre'

// Muestra los números que va a contar la presentación y baja la foto
// `presentacion.json`. Para que se vea en /presentacion, el archivo va en la
// carpeta `public/` del proyecto y se sube con el próximo deploy.
// También baja `arquitecto.json`: los mazos publicados (solo alias) con los que
// se puede volver a pelear en /presentacion/arquitecto. Va en la misma carpeta.
export default function ExportarPresentacion({ datos, aulas, arquitecto }: { datos: DatosPresentacion; aulas: string[]; arquitecto: ArchivoArquitecto }) {
  const [inicio, setInicio] = useState(datos.inicio ?? '')
  const foto: DatosPresentacion = { ...datos, inicio: inicio || null }

  const descargar = (contenido: unknown = foto, nombre = 'presentacion.json') => {
    const blob = new Blob([JSON.stringify(contenido, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = nombre
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const fila = (k: string, v: React.ReactNode) => (
    <tr key={k} style={{ borderBottom: '1px solid hsl(var(--tx3))' }}><td style={{ padding: '6px 0' }}>{k}</td><td style={{ textAlign: 'right', fontFamily: 'var(--font-jersey), monospace', fontSize: 24 }}>{v}</td></tr>
  )

  return (
    <Win title="PRESENTACION.JSON" active bodyStyle={{ padding: 16 }}>
      <p className="label-mono" style={{ marginBottom: 12 }}>Solo lectura · cuenta {aulas.join(' / ') || 'ninguna aula'}</p>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 16, marginBottom: 14 }}>
        <tbody>
          {fila('Alumnos', datos.alumnos)}
          {datos.turnos.map((t) => fila(`Turno ${t.turno}: jefes vencidos · batallas ganadas`, `${t.jefes} · ${t.victorias}`))}
          {fila('Jefes vencidos (cartas)', (datos.jefesVencidos ?? []).length)}
          {fila('Cofres secretos abiertos', datos.cofresSecretos)}
          {fila('Cofres secretos por acto (I · II · III · IV)', (datos.cofres ?? []).map((c) => c.abiertos).join(' · '))}
          {fila('Mazos para pelear con el Arquitecto (mañana · tarde)', `${arquitecto.mazos.filter((m) => m.turno === 'mañana').length} · ${arquitecto.mazos.filter((m) => m.turno === 'tarde').length}`)}
          {fila('Jefes secretos vencidos (alumnos)', (datos.jefesSecretos ?? []).map((j) => j.vencidos).join(' · '))}
        </tbody>
      </table>
      <label className="flex items-center gap-2" style={{ flexWrap: 'wrap', marginBottom: 14 }}>
        <span>Empezó el</span>
        <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className="input" style={{ width: "auto" }} />
        {inicio && <span style={{ color: 'hsl(var(--tx2))' }}>{fechaLarga(inicio)}</span>}
      </label>
      <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="sys-tool sys-tool--solid" onClick={() => descargar()}>descargar presentacion.json</button>
        <button type="button" className="sys-tool" onClick={() => descargar(arquitecto, 'arquitecto.json')}>descargar arquitecto.json</button>
      </div>
    </Win>
  )
}
