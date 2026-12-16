'use client'

import { useState } from 'react'
import Win from '@/components/ui/Win'
import { fechaLarga, type DatosPresentacion } from '@/lib/game/presentacion'

// Muestra los números que va a contar la presentación y baja la foto
// `presentacion.json`. Para que se vea en /presentacion, el archivo va en la
// carpeta `public/` del proyecto y se sube con el próximo deploy.
export default function ExportarPresentacion({ datos, aulas }: { datos: DatosPresentacion; aulas: string[] }) {
  const [inicio, setInicio] = useState(datos.inicio ?? '')
  const foto: DatosPresentacion = { ...datos, inicio: inicio || null }

  const descargar = () => {
    const blob = new Blob([JSON.stringify(foto, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'presentacion.json'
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
          {fila('Jefes secretos vencidos (alumnos)', (datos.jefesSecretos ?? []).map((j) => j.vencidos).join(' · '))}
        </tbody>
      </table>
      <label className="flex items-center gap-2" style={{ flexWrap: 'wrap', marginBottom: 14 }}>
        <span>Empezó el</span>
        <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className="input" style={{ width: "auto" }} />
        {inicio && <span style={{ color: 'hsl(var(--tx2))' }}>{fechaLarga(inicio)}</span>}
      </label>
      <button type="button" className="sys-tool sys-tool--solid" onClick={descargar}>descargar presentacion.json</button>
    </Win>
  )
}
