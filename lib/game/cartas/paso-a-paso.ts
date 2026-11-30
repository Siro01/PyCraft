// ─── Las cartas, paso a paso: la versión corta para el docente ─────────────
// Una página de la Planificación, antes del Arquitecto, que cuenta en
// palabras simples qué hace el alumno para armar su mazo, de la clase del
// jefe 8 hasta publicarlo, ordenada por clase (antes, Proyecto 1, 2, 3 y el
// Arquitecto). Es la ÚNICA guía del proyecto final: los códigos
// de ejemplo y el "si se traban" salen de plan-final.ts (los datos), así hay
// un solo mazo de ejemplo.

import { PLAN_FINAL, VALORES_VALIDOS, fechaCorta, type CodigoPlan, type LugarPlan } from './plan-final'

export interface PasoCartas {
  titulo: string
  donde: LugarPlan
  /** En qué clase se hace: "Clase del jefe 8"… */
  cuando: string
  /** Qué hacen los chicos, en una o dos frases. */
  hacen: string
  ejemplo?: CodigoPlan
  /** Cómo se da cuenta el docente de que ese paso está hecho. */
  listo: string
  /** Qué decir si se traban (va escondido detrás de un botón chico). */
  traban?: string[]
}

function ejemploDe(paginaId: string, i: number): CodigoPlan {
  const codigo = PLAN_FINAL.find((p) => p.id === paginaId)?.proyectar[i]
  if (!codigo) throw new Error(`plan-final: no hay código ${i} en ${paginaId}`)
  return codigo
}

function trabasDe(paginaId: string): string[] {
  const p = PLAN_FINAL.find((x) => x.id === paginaId)
  if (!p) throw new Error(`plan-final: no hay página ${paginaId}`)
  return p.siSeTraban
}

/** Qué es Mi Reino, para quien no lo usó nunca. */
export const MI_REINO_EXPLICADO: string[] = [
  'Mi Reino es la **base de datos propia** de cada chico. Es un lugar del mapa del Acto II y se abre cuando vencen al Constructor del Vacío (jefe 7).',
  'Ahí escriben SQL de verdad (`CREATE TABLE`, `INSERT`, `SELECT`, `UPDATE`) y todo lo que crean **queda guardado en su cuenta**.',
  'Su mazo es una tabla de Mi Reino que se llama `cartas`: **cada fila es una carta**.',
  'Desde Python el mazo **se lee** con `mi_reino()`, pero no se cambia. Para cambiar una carta se usa SQL, en Mi Reino o en AreaTrabajo.',
]

export const PASOS_CARTAS: PasoCartas[] = [
  {
    titulo: 'Elegir el tema del mazo',
    donde: 'Mi Reino',
    cuando: 'Clase del jefe 8',
    hacen: 'Cada uno elige de qué es su mazo (robots, comidas, mascotas…) e inventa una característica propia para sus cartas: sabor, velocidad, batería.',
    listo: 'Cada chico sabe su tema y su característica inventada.',
  },
  {
    titulo: 'Crear la tabla cartas',
    donde: 'Mi Reino',
    cuando: 'Clase del jefe 8',
    hacen: 'Escriben el `CREATE TABLE cartas` y lo ejecutan. Las primeras columnas son iguales para todos; la última es la característica que inventaron.',
    ejemplo: ejemploDe('jefe-8', 0),
    listo: 'En Mi Reino aparece la tabla `cartas`.',
    traban: trabasDe('jefe-8'),
  },
  {
    titulo: 'Cargar las 6 cartas',
    donde: 'Mi Reino',
    cuando: 'Clases de los jefes 8 y 9',
    hacen: `Cargan sus cartas con \`INSERT\` hasta tener 6 justas. El poder va de 1 a 10, la rareza solo puede ser ${VALORES_VALIDOS.rareza} y el color ${VALORES_VALIDOS.color}.`,
    ejemplo: ejemploDe('jefe-8', 1),
    listo: '`SELECT COUNT(*) FROM cartas` da 6.',
    traban: trabasDe('jefe-9'),
  },
  {
    titulo: 'Mirar, cambiar y ordenar el mazo',
    donde: 'Mi Reino',
    cuando: 'Clases de los jefes 9 y 10',
    hacen: 'Le hacen preguntas al mazo con `WHERE`, cambian una carta con `UPDATE` (siempre con `WHERE`) y lo ordenan de la más fuerte a la más débil.',
    ejemplo: {
      lang: 'sql',
      nota: 'Ese orden es el orden en que juegan sus cartas en la arena.',
      codigo: `${ejemploDe('jefe-10', 0).codigo}\n\n${ejemploDe('jefe-10', 1).codigo}`,
    },
    listo: 'Ven su mazo ordenado con `ORDER BY poder DESC`.',
    traban: trabasDe('jefe-10'),
  },
  {
    titulo: 'Leer el mazo desde Python',
    donde: 'Patio de prácticas',
    cuando: 'Clase del jefe 11',
    hacen: 'En el Patio, en modo Python, leen su mazo con `mi_reino()` y lo recorren con un `for`. Es igual a la máquina `sql()` del Nexo, pero trae SUS cartas.',
    ejemplo: ejemploDe('jefe-11', 0),
    listo: 'Ven sus 6 cartas impresas en la consola del Patio.',
    traban: trabasDe('jefe-11'),
  },
  {
    titulo: 'Abrir AreaTrabajo y ponerle título al mazo',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 1',
    hacen: 'Abren areatrabajo.exe y le ponen título, lema y alias al mazo. Su tabla y sus 6 cartas de Mi Reino ya aparecen solas.',
    listo: 'La guía de AreaTrabajo marca CREAR ✓. Aparece el Monigote de **Paja**.',
  },
  {
    titulo: 'Balancear: arreglar las cartas rotas',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 1',
    hacen: 'Buscan las cartas que se pasan del tope de su rareza (común 5, rara 7, épica 9, legendaria 10) y dejan la suma de poder del mazo en 30 o menos.',
    ejemplo: ejemploDe('proyecto-1', 1),
    listo: 'La guía de AreaTrabajo marca BALANCEAR ✓. Aparece el Monigote **Balanza**.',
    traban: trabasDe('proyecto-1'),
  },
  {
    titulo: 'Programar la carta y el revisor',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 2',
    hacen: 'Completan los huecos de dos funciones de Python: `carta(fila)`, que dibuja la carta en texto, y `revisar(fila)`, que dice si una carta cumple las reglas.',
    listo: 'La guía de AreaTrabajo marca PROGRAMAR ✓. Aparece el Monigote **Robot**.',
    traban: trabasDe('proyecto-2'),
  },
  {
    titulo: 'Dibujar, probar y publicar',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 3',
    hacen: 'Dibujan el frente de cada carta, juegan una partida de prueba contra la CPU con ⚔ PROBAR y publican el mazo para la muestra. El dibujo es decoración: no cambia la pelea, que no se queden toda la clase en una carta.',
    listo: 'El mazo aparece publicado en areatrabajo.exe del panel.',
    traban: trabasDe('proyecto-3'),
  },
  {
    titulo: 'Pelear y ponerse al día',
    donde: 'Batalla',
    cuando: 'Clase del Arquitecto',
    hacen: 'Primero pelean contra el Arquitecto. Después, quien no publicó termina en AreaTrabajo; quien ya publicó pelea los monigotes que le falten o mejora el arte.',
    listo: 'Todos los mazos del aula publicados.',
    traban: trabasDe('jefe-14'),
  },
]

/** Una clase de la guía: su título, cuándo es y qué pasos se hacen. */
export interface ClaseCartas {
  titulo: string
  /** Fecha y duración, en una línea. */
  meta: string
  pasos: PasoCartas[]
}

const fechas = (paginaId: string): string => {
  const p = PLAN_FINAL.find((x) => x.id === paginaId)
  if (!p) throw new Error(`plan-final: no hay página ${paginaId}`)
  return p.manana === p.tarde ? fechaCorta(p.manana) : `${fechaCorta(p.manana)} y ${fechaCorta(p.tarde)}`
}

const deClase = (cuando: string) => PASOS_CARTAS.filter((p) => p.cuando === cuando)

/** Los pasos ordenados por clase: así se lee la guía en la Planificación. */
export const CLASES_CARTAS: ClaseCartas[] = [
  {
    titulo: 'Antes: clases de los jefes 8 a 11',
    meta: '15 min al final de cada clase, después del jefe',
    pasos: PASOS_CARTAS.filter((p) => p.donde === 'Mi Reino' || p.donde === 'Patio de prácticas'),
  },
  { titulo: 'Proyecto 1', meta: `${fechas('proyecto-1')} · la clase entera`, pasos: deClase('Proyecto 1') },
  { titulo: 'Proyecto 2', meta: `${fechas('proyecto-2')} · la clase entera`, pasos: deClase('Proyecto 2') },
  { titulo: 'Proyecto 3', meta: `${fechas('proyecto-3')} · la clase entera`, pasos: deClase('Proyecto 3') },
  { titulo: 'Clase del Arquitecto', meta: `${fechas('jefe-14')} · el jefe primero`, pasos: deClase('Clase del Arquitecto') },
]

// ─── Calendario por turno (del Proyecto 1 a la muestra) ──────────────────────
// Mañana: martes y miércoles · Tarde: martes y jueves. null = ese turno no
// tiene clase ese día. tests/cartas/paso-a-paso.test.ts revisa que cada clase
// caiga en un día de su turno.

export const DIAS_TURNO = { manana: 'martes y miércoles', tarde: 'martes y jueves' } as const

export interface DiaCalendario {
  /** aaaa-mm-dd */
  fecha: string
  manana: string | null
  tarde: string | null
  /** Sin clase para nadie (feriado). */
  feriado?: boolean
}

export const CALENDARIO_CARTAS: DiaCalendario[] = [
  { fecha: '2026-11-24', manana: 'Proyecto 1', tarde: 'Proyecto 1' },
  { fecha: '2026-11-25', manana: 'Proyecto 2', tarde: null },
  { fecha: '2026-11-26', manana: null, tarde: 'Proyecto 2' },
  { fecha: '2026-12-01', manana: 'Proyecto 3', tarde: 'Proyecto 3' },
  { fecha: '2026-12-02', manana: 'Arquitecto', tarde: null },
  { fecha: '2026-12-03', manana: null, tarde: 'Arquitecto' },
  { fecha: '2026-12-08', manana: 'Feriado', tarde: 'Feriado', feriado: true },
  { fecha: '2026-12-09', manana: 'Torneo', tarde: null },
  { fecha: '2026-12-10', manana: null, tarde: 'Torneo' },
  { fecha: '2026-12-15', manana: 'Libre · cerrar mazos y exportar', tarde: 'Libre · cerrar mazos y exportar' },
  { fecha: '2026-12-16', manana: 'Libre · ensayo', tarde: null },
  { fecha: '2026-12-17', manana: null, tarde: 'Libre · ensayo' },
  { fecha: '2026-12-18', manana: 'Muestra', tarde: 'Muestra' },
]

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

/** "mar 1/12" */
export function diaCorto(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return `${DIAS[new Date(a, m - 1, d).getDay()]} ${d}/${m}`
}

/** Antes de cada etapa: lo que el docente tiene que tener listo. */
export const AVISOS_CARTAS: string[] = [
  'Antes del Proyecto 1, abrí el proyecto para cada aula en aulas.exe (columna Proyecto). Sin eso, los chicos no ven areatrabajo.exe.',
  'Al cerrar CREAR, BALANCEAR y PROGRAMAR aparece un **monigote**: 3 ataques cortos con su propio mazo. No frena publicar; quien lo deja para después lo encuentra en el ícono del capítulo.',
  'Torneo Mañana vs Tarde (9 y 10/12): botón "Correr torneo" en el panel; se proyecta el marcador por equipo, nunca quién quedó último.',
  'Muestra (18/12): el día anterior, "Exportar muestra" en el panel y probar /muestra sin wifi en la PC del stand.',
]
