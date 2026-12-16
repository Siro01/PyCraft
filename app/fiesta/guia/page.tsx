import Link from 'next/link'
import Header from '@/components/layout/Header'
import ProgramShell from '@/components/ui/ProgramShell'
import Win from '@/components/ui/Win'
import { PREGUNTAS } from '@/lib/game/fiesta/preguntas'
import { JEFES_EXTRA, PREMIO_EXTRA, type JefeExtra } from '@/lib/game/extras/jefes'
import { PODIO_VISIBLE } from '@/lib/game/fiesta/juego'

export const metadata = { title: 'Guía de la despedida · Docente' }

// La guía del docente para las últimas clases: cómo correr la Fiesta (el
// kahoot) y cómo enseñar rápido los dos jefes extra del Acto III.

const jersey = 'var(--font-jersey), monospace'
const texto = 'var(--font-text), monospace'

const TEMA: Record<string, string> = { python: 'Python', sql: 'SQL', mixto: 'Python + SQL', taller: 'Del taller' }

/** Errores típicos de cada jefe y qué decir (con calma, como Rodolfo). */
const TRABAS: Record<string, { error: string; decir: string }[]> = {
  malabarista: [
    { error: "WHERE numero = magia (sin comillas)", decir: "Los textos van entre comillas simples: 'magia'. Los números, sin comillas." },
    { error: 'ORDER BY antes del WHERE', decir: 'El orden es siempre SELECT → FROM → WHERE → ORDER BY. Primero colás, después ordenás.' },
    { error: 'Ordena al revés', decir: 'Sin nada (o ASC) es de menor a mayor; DESC es de mayor a menor.' },
    { error: 'WHERE edad => 12', decir: '"Mayor o igual" se escribe >= (primero el signo de mayor).' },
  ],
  domador: [
    { error: 'SELECT numero, COUNT(*) FROM artistas; (sin GROUP BY)', decir: 'Si pedís una columna y una cuenta, hay que armar las pilas: GROUP BY numero.' },
    { error: 'COUNT(numero = magia)', decir: 'COUNT(*) cuenta filas; el filtro va en el WHERE, como siempre.' },
    { error: 'Se asusta con 11.5', decir: 'El promedio puede tener coma: está bien. En SQL la coma se escribe con punto.' },
    { error: 'SUM(*)', decir: 'SUM necesita saber qué columna sumar: SUM(aplausos).' },
  ],
}

/** Guion de 10 minutos por jefe, para el proyector. */
const GUION: Record<string, string[]> = {
  malabarista: [
    'Mostrá la tabla artistas ("Ver la tabla artistas") y preguntá: ¿cuántas filas hay? ¿qué columnas?',
    'Tarjeta 1 (SELECT): "es mirar el cartel del circo: elegís qué columnas ver". Probala en vivo.',
    'Tarjeta 2 (WHERE): "el colador". Pedí que adivinen quiénes hacen magia antes de apretar Probar.',
    'Tarjeta 3 (ORDER BY): probala con y sin DESC. Que griten "¡de mayor a menor!".',
    'Mandalos a la Práctica: tiene huecos ___ y pista 💡. La pelea se abre sola al terminarla.',
  ],
  domador: [
    'Recordá al Contador de Almas: COUNT cuenta, SUM suma, AVG promedia.',
    'Tarjeta 1 (COUNT): ¿cuántos artistas hay? Que cuenten a mano en la tabla y después lo pruebe SQL.',
    'Tarjeta 2 (SUM y AVG): una sola consulta trae las dos cosas.',
    'Tarjeta 3 (GROUP BY): "arma una pila por número y cuenta cada pila". Dibujá 4 pilas en el pizarrón.',
    'Mandalos a la Práctica. Los que terminen, a la pelea.',
  ],
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Win title={titulo} active bodyStyle={{ padding: '14px 18px', display: 'grid', gap: 10, fontFamily: texto, fontSize: 16, lineHeight: 1.45 }}>
      {children}
    </Win>
  )
}

function JefeGuia({ j }: { j: JefeExtra }) {
  return (
    <Seccion titulo={`${j.titulo} · ${j.nombre} · ${j.tema}`}>
      <p style={{ margin: 0 }}>{j.resumen} Partes: Rodolfo explica (3 tarjetas) → Práctica ({j.practica.length}, con huecos) → Pelea ({j.pelea.length} ataques). Primera victoria: {PREMIO_EXTRA} diamantes.</p>
      <div style={{ fontFamily: jersey, fontSize: 22 }}>Guion de 10 minutos</div>
      <ol style={{ margin: 0, paddingLeft: 22 }}>{GUION[j.id].map((g, i) => <li key={i}>{g}</li>)}</ol>
      <div style={{ fontFamily: jersey, fontSize: 22 }}>Si se traban</div>
      <ul style={{ margin: 0, paddingLeft: 22 }}>
        {TRABAS[j.id].map((t, i) => <li key={i}><code>{t.error}</code> → {t.decir}</li>)}
      </ul>
      <details>
        <summary style={{ cursor: 'pointer', fontFamily: jersey, fontSize: 20 }}>Soluciones (práctica y pelea)</summary>
        <ol style={{ margin: '8px 0 0', paddingLeft: 22 }}>
          {[...j.practica, ...j.pelea].map((e) => (
            <li key={e.id} style={{ marginBottom: 6 }}>
              {e.consigna}<br /><code style={{ fontFamily: 'var(--font-mono), monospace' }}>{e.solucion}</code>
            </li>
          ))}
        </ol>
      </details>
    </Seccion>
  )
}

export default function GuiaDespedidaPage() {
  return (
    <div className="min-h-screen desk-theme">
      <Header />
      <main className="mx-auto px-4 py-6" style={{ maxWidth: 980 }}>
        <ProgramShell backHref="/admin" backLabel="Volver al panel" bodyClassName="p-3 sm:p-5">
          <div style={{ display: 'grid', gap: 16 }}>
            <div style={{ fontFamily: jersey, fontSize: 48, lineHeight: 0.9 }}>GUÍA DE LA DESPEDIDA</div>

            <Seccion titulo="Una clase posible">
              <ol style={{ margin: 0, paddingLeft: 22 }}>
                <li><b>10 min</b> · En el proyector, un jefe extra con su guion (abajo). Los chicos lo buscan en el Acto III.</li>
                <li><b>30 min</b> · Cada uno hace la práctica y la pelea a su ritmo. Los que terminan, van por el otro jefe.</li>
                <li><b>30 min</b> · La Fiesta: todos a la carpa del Acto IV. Partida media (21 preguntas) son unos 20 minutos.</li>
                <li><b>5 min</b> · Podio final y despedida.</li>
              </ol>
            </Seccion>

            <Seccion titulo="La Fiesta (el kahoot)">
              <ol style={{ margin: 0, paddingLeft: 22 }}>
                <li>En la PC del proyector abrí <Link href="/fiesta/host">la pantalla de la fiesta</Link>, elegí el aula y el largo, y apretá <b>Abrir la fiesta</b>.</li>
                <li>Los chicos entran al mapa → <b>Acto IV</b> → la <b>carpa del circo</b> (después del Arquitecto), eligen un apodo y aparecen en el proyector con su avatar.</li>
                <li>Si un apodo no va, hacé clic sobre él en la sala para sacarlo de la fiesta.</li>
                <li><b>Enter</b> o la barra espaciadora pasa al paso siguiente. Cada pregunta se revela sola cuando contestaron todos o cuando se acaba el tiempo.</li>
                <li>Al revelar, Rodolfo (con gorrito) explica la respuesta: es el momento de leerla en voz alta.</li>
                <li>Si se recarga la pantalla del proyector, la partida sigue donde estaba.</li>
              </ol>
              <p style={{ margin: 0 }}>
                <b>Puntos:</b> una correcta vale de 500 a 1000 según lo rápido, más un plus por racha. Equivocarse no resta.
                <b> Podio:</b> en el proyector solo los primeros {PODIO_VISIBLE} por apodo (y solo los que sumaron); cada chico ve su puesto exacto en su PC.
              </p>
              <p style={{ margin: 0 }}>Hace falta internet y que cada chico tenga su aula asignada: la fiesta es por aula.</p>
            </Seccion>

            <Seccion titulo={`Las ${PREGUNTAS.length} preguntas (en el orden de la partida)`}>
              <p style={{ margin: 0, color: 'hsl(var(--tx2))' }}>La corta usa las primeras 10, la media las primeras 20; la de despedida va siempre al final. En pantalla las opciones salen mezcladas.</p>
              <ol style={{ margin: 0, paddingLeft: 26 }}>
                {PREGUNTAS.map((q) => (
                  <li key={q.id} style={{ marginBottom: 8 }}>
                    <span style={{ fontFamily: jersey, fontSize: 18, padding: '0 6px', border: '1px solid hsl(var(--tx))', marginRight: 6 }}>{TEMA[q.tema]}</span>
                    {q.texto}
                    {q.codigo && <pre className="fiesta-codigo" style={{ fontSize: 14, margin: '4px 0' }}>{q.codigo}</pre>}
                    <div><b>Respuesta:</b> {q.correcta === 'todas' ? 'todas valen' : q.opciones[q.correcta]} · <i>{q.dice}</i></div>
                  </li>
                ))}
              </ol>
            </Seccion>

            {JEFES_EXTRA.map((j) => <JefeGuia key={j.id} j={j} />)}

            <Seccion titulo="Para tener en cuenta">
              <ul style={{ margin: 0, paddingLeft: 22 }}>
                <li>Los jefes extra son opcionales: no cambian el progreso de nadie ni frenan nada.</li>
                <li>El avance de los extras se guarda en la PC; los diamantes del premio van a la cuenta con el resto de la tienda.</li>
                <li>La pelea de cada extra se abre recién con la práctica terminada.</li>
              </ul>
            </Seccion>
          </div>
        </ProgramShell>
      </main>
    </div>
  )
}
