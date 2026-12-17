// ─── Las cartas, paso a paso: la versión corta para el docente ─────────────
// Una página de la Planificación, antes del Arquitecto, que cuenta en
// palabras simples qué hace el alumno para armar su mazo desde cero hasta
// publicarlo, ordenada por clase (Proyecto 1, 2, 3 y "Terminar y publicar"),
// con el calendario por turno. Es la ÚNICA guía del proyecto final: los códigos
// de ejemplo y el "si se traban" salen de plan-final.ts (los datos), así hay
// un solo mazo de ejemplo.

import { PLAN_FINAL, VALORES_VALIDOS, type CodigoPlan, type LugarPlan } from './plan-final'
import { PASOS, marcador } from './guia'
import type { MejoraId } from './mejoras'

export interface CodigoResuelto {
  plantilla: string
  /** Una por cada ___, en orden. */
  respuestas: string[]
}

/** El código con los huecos completos, listo para copiar. */
export const completar = (r: CodigoResuelto): string => {
  let i = 0
  return r.plantilla.replace(/___/g, () => r.respuestas[i++] ?? '___')
}

export interface PasoCartas {
  titulo: string
  donde: LugarPlan
  /** En qué clase se hace: "Clase del jefe 8"… */
  cuando: string
  /** Qué hacen los chicos, en una o dos frases. */
  hacen: string
  ejemplo?: CodigoPlan
  /** La plantilla que ve el chico y lo que va en cada hueco: la guía la completa con un botón. */
  resuelto?: CodigoResuelto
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

/** La misma plantilla que se abre en AreaTrabajo (así nunca quedan distintas). */
function resueltoDe(paso: 7 | 8, respuestas: string[]): CodigoResuelto {
  return { plantilla: `${marcador(paso, 'python')}\n${PASOS[paso].plantilla!.codigo}`, respuestas }
}

/** carta() y revisar() juntas en un solo código: así se proyecta para terminar el mazo. */
function resueltoJunto(): CodigoResuelto {
  const r7 = resueltoDe(7, ['cartas', 'nombre', 'poder'])
  const r8 = resueltoDe(8, ['poder_max', 'and', 'False'])
  return { plantilla: `${r7.plantilla}\n\n${r8.plantilla}`, respuestas: [...r7.respuestas, ...r8.respuestas] }
}

/** El "si se traban" de una página de plan-final (o una parte: desde, hasta). */
function trabasDe(paginaId: string, desde = 0, hasta?: number): string[] {
  const p = PLAN_FINAL.find((x) => x.id === paginaId)
  if (!p) throw new Error(`plan-final: no hay página ${paginaId}`)
  return p.siSeTraban.slice(desde, hasta)
}

/** Qué es Mi Reino, para quien no lo usó nunca. */
export const MI_REINO_EXPLICADO: string[] = [
  'Mi Reino es la **base de datos propia** de cada chico (se abrió al vencer al Constructor del Vacío, jefe 7). AreaTrabajo escribe ahí.',
  'Escriben SQL de verdad (`CREATE TABLE`, `INSERT`, `SELECT`, `UPDATE`) y todo lo que crean **queda guardado en su cuenta**.',
  'Su mazo es una tabla que se llama `cartas`: **cada fila es una carta**.',
  'Desde Python el mazo **se lee** con `mi_reino()`, pero no se cambia. Para cambiar una carta se usa SQL.',
]

/** Las dos tandas de INSERT del mazo de ejemplo, juntas: las 6 cartas. */
const SEIS_CARTAS: CodigoPlan = {
  lang: 'sql',
  nota: 'El id no se escribe: SQLite lo pone solo. No se preocupen si una carta tiene mucho poder: se arregla en el Proyecto 2.',
  codigo: `${ejemploDe('jefe-8', 1).codigo}\n\n${ejemploDe('jefe-9', 0).codigo}`,
}

export const PASOS_CARTAS: PasoCartas[] = [
  // ── Proyecto 1: CREAR, desde cero ──
  {
    titulo: 'Elegir el tema y ponerle título',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 1',
    hacen: 'Abren areatrabajo.exe, eligen de qué es su mazo (robots, comidas, mascotas…) y le ponen título, lema y alias. También inventan una característica para sus cartas: sabor, velocidad, batería.',
    listo: 'La guía marca el paso 1 ✓.',
  },
  {
    titulo: 'Crear la tabla cartas',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 1',
    hacen: 'Completan el `CREATE TABLE cartas` y lo ejecutan. Las primeras columnas son iguales para todos; la última es la característica que inventaron.',
    ejemplo: ejemploDe('jefe-8', 0),
    listo: 'La guía marca el paso 2 ✓.',
    traban: trabasDe('jefe-8', 0, 3),
  },
  {
    titulo: 'Cargar las 6 cartas',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 1',
    hacen: `Cargan sus cartas con \`INSERT\` hasta tener 6 justas, de al menos 2 colores. El poder va de 1 a 10, la rareza solo puede ser ${VALORES_VALIDOS.rareza} y el color ${VALORES_VALIDOS.color}.`,
    ejemplo: SEIS_CARTAS,
    listo: 'La guía marca CREAR ✓. Aparece el Monigote de **Paja**.',
    traban: trabasDe('jefe-9'),
  },
  // ── Proyecto 2: BALANCEAR y empezar a programar ──
  {
    titulo: 'Balancear: arreglar las cartas rotas',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 2',
    hacen: 'Leen las reglas (`SELECT * FROM reglas`), buscan las cartas que se pasan del tope de su rareza (común 5, rara 7, épica 9, legendaria 10), dejan la suma de poder en 30 o menos y guardan su orden de batalla.',
    ejemplo: ejemploDe('proyecto-1', 1),
    listo: 'La guía marca BALANCEAR ✓. Aparece el Monigote **Balanza**.',
    traban: [...trabasDe('proyecto-1'), ...trabasDe('jefe-10', 0, 2)],
  },
  {
    titulo: 'Programar la carta',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 2',
    hacen: 'Abren el paso 7 de la guía y completan los huecos de `carta(fila)`, que dibuja la carta en texto.',
    resuelto: resueltoDe(7, ['cartas', 'nombre', 'poder']),
    listo: 'La guía marca el paso 7 ✓.',
    traban: trabasDe('proyecto-2', 0, 2),
  },
  // ── Proyecto 3: terminar de programar y pelear ──
  {
    titulo: 'Programar el revisor',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 3',
    hacen: 'Abren el paso 8 y completan `revisar(fila)`, que dice si una carta cumple las reglas. Va debajo del paso 7, sin borrarlo. La plataforma la prueba sola con 4 cartas: 2 bien y 2 rotas.',
    resuelto: resueltoDe(8, ['poder_max', 'and', 'False']),
    listo: 'La guía marca PROGRAMAR ✓. Aparece el Monigote **Robot**.',
    traban: trabasDe('proyecto-2', 2),
  },
  {
    titulo: 'Probar contra la CPU',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 3',
    hacen: 'Con el botón ⚔ PROBAR de abajo juegan una partida entera contra un mazo de la CPU. Ganar o perder da lo mismo.',
    listo: 'La guía marca el paso 9 ✓.',
    traban: trabasDe('proyecto-3', 1, 3),
  },
  // ── 15/12: terminar y publicar ──
  {
    titulo: 'Juntar carta() y revisar() en un solo código',
    donde: 'AreaTrabajo',
    cuando: 'Terminar y publicar',
    hacen: 'Los pasos 7 y 8 quedan ✓ solo si `carta()` y `revisar()` están **juntas en el editor y se ejecutan en una sola tanda**. Si alguien borró una para escribir la otra, la vuelve a pegar arriba (paso 7) y abajo (paso 8), y toca EJECUTAR una vez. Proyectá este código completo para que lo copien.',
    resuelto: resueltoJunto(),
    listo: 'Al ejecutar aparecen "carta() funciona" y "revisar() acertó las 4 cartas de prueba", y la guía marca 7 ✓ y 8 ✓.',
  },
  {
    titulo: 'Dibujar y publicar',
    donde: 'AreaTrabajo',
    cuando: 'Terminar y publicar',
    hacen: 'Primero publican (se habilita con los pasos 1 a 9 hechos). Después dibujan el frente de las cartas en DISEÑO y vuelven a publicar. El dibujo es decoración: no cambia la pelea.',
    listo: 'El mazo aparece publicado en areatrabajo.exe del panel.',
    traban: [trabasDe('proyecto-3', 0, 1)[0], trabasDe('proyecto-3', 3)[0], trabasDe('jefe-14')[0]],
  },
]

// ─── Calendario por turno (del Proyecto 1 a la muestra) ──────────────────────
// Mañana: martes y miércoles · Tarde: martes y jueves. null = ese turno no
// tiene clase ese día. Es la fuente de las fechas de cada clase de la guía.
// tests/cartas/paso-a-paso.test.ts revisa que cada clase caiga en su turno.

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
  { fecha: '2026-12-01', manana: 'Proyecto 1', tarde: 'Proyecto 1' },
  { fecha: '2026-12-02', manana: 'Proyecto 2', tarde: null },
  { fecha: '2026-12-03', manana: null, tarde: 'Proyecto 2' },
  { fecha: '2026-12-08', manana: 'Feriado', tarde: 'Feriado', feriado: true },
  { fecha: '2026-12-09', manana: 'Proyecto 3', tarde: null },
  { fecha: '2026-12-10', manana: null, tarde: 'Proyecto 3' },
  { fecha: '2026-12-15', manana: 'Terminar y publicar', tarde: 'Terminar y publicar' },
  { fecha: '2026-12-16', manana: 'Torneo', tarde: null },
  { fecha: '2026-12-17', manana: null, tarde: 'Torneo' },
  { fecha: '2026-12-18', manana: 'Muestra + Arquitecto', tarde: 'Muestra + Arquitecto' },
]

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

/** "mar 1/12" */
export function diaCorto(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return `${DIAS[new Date(a, m - 1, d).getDay()]} ${d}/${m}`
}

/** "1/12", o "2/12 mañana · 3/12 tarde" si cada turno va otro día. */
function fechasDe(clase: string): string {
  const m = CALENDARIO_CARTAS.find((d) => d.manana === clase)
  const t = CALENDARIO_CARTAS.find((d) => d.tarde === clase)
  if (!m || !t) throw new Error(`calendario: falta ${clase} en algún turno`)
  const corta = (iso: string) => diaCorto(iso).split(' ')[1]
  return m.fecha === t.fecha ? diaCorto(m.fecha) : `${corta(m.fecha)} mañana · ${corta(t.fecha)} tarde`
}

/** Un tramo de la clase: cuántos minutos y qué pasa. */
export interface Tramo {
  min: number
  que: string
}

/** Una clase de la guía: cuándo es, cómo va minuto a minuto y qué pasos se hacen. */
export interface ClaseCartas {
  titulo: string
  /** De qué se trata, en pocas palabras. */
  tema: string
  /** Fechas por turno, en una línea. */
  fechas: string
  /** Minuto a minuto: suma 90 (una clase de 1h30). */
  tramos: Tramo[]
  /** ⭐ Para el que termina antes (va escondido). */
  siTerminan: string
  /** Y después, las Mejoras ✦ que tocan en esta clase (en orden). */
  mejoras: MejoraId[]
  /** Qué mirar en el panel docente (va escondido). */
  enElPanel: string
  pasos: PasoCartas[]
}

export const MINUTOS_CLASE = 90

const clase = (titulo: string, tema: string, tramos: Tramo[], siTerminan: string, enElPanel: string, mejoras: MejoraId[] = []): ClaseCartas => ({
  titulo, tema, fechas: fechasDe(titulo), tramos, siTerminan, mejoras, enElPanel,
  pasos: PASOS_CARTAS.filter((p) => p.cuando === titulo),
})

const terminan = (paginaId: string): string => {
  const t = PLAN_FINAL.find((x) => x.id === paginaId)?.siTerminan
  if (!t) throw new Error(`plan-final: ${paginaId} no tiene "si terminan"`)
  return t
}

/** Los pasos ordenados por clase: así se lee la guía en la Planificación. */
export const CLASES_CARTAS: ClaseCartas[] = [
  clase('Proyecto 1', 'crear el mazo desde cero',
    [{ min: 10, que: 'explicar y proyectar' }, { min: 15, que: 'tema' }, { min: 20, que: 'tabla' }, { min: 30, que: 'las 6 cartas' }, { min: 15, que: 'monigote' }],
    terminan('jefe-8'),
    'areatrabajo.exe: quién sigue en CREAR. Ayudalos primero a ellos.'),
  clase('Proyecto 2', 'balancear y empezar a programar',
    [{ min: 10, que: 'explicar las reglas' }, { min: 30, que: 'balancear' }, { min: 15, que: 'monigote' }, { min: 35, que: 'carta()' }],
    terminan('proyecto-1'),
    'areatrabajo.exe: quién quedó en CREAR o BALANCEAR.',
    ['radar', 'gritos', 'ajuste']),
  clase('Proyecto 3', 'terminar de programar y pelear',
    [{ min: 10, que: 'explicar revisar()' }, { min: 35, que: 'revisar()' }, { min: 15, que: 'monigote' }, { min: 30, que: 'probar contra la CPU' }],
    terminan('proyecto-3'),
    'areatrabajo.exe: quién no llegó a PROGRAMAR.',
    ['presentador', 'informe', 'lujo']),
  clase('Terminar y publicar', 'colchón para los atrasados',
    [{ min: 10, que: 'explicar publicar' }, { min: 30, que: 'publicar y ponerse al día' }, { min: 40, que: 'dibujar' }, { min: 10, que: 'exportar la muestra' }],
    terminan('jefe-14'),
    'areatrabajo.exe: quién falta publicar. Al final, "Exportar muestra".'),
]

/** Antes de cada etapa: lo que el docente tiene que tener listo. */
export const AVISOS_CARTAS: string[] = [
  'Antes del Proyecto 1, abrí el proyecto para cada aula en aulas.exe (columna Proyecto). Sin eso, los chicos no ven areatrabajo.exe.',
  'Al cerrar CREAR, BALANCEAR y PROGRAMAR aparece un **monigote**: 3 ataques cortos con su propio mazo. No frena publicar; quien lo deja para después lo encuentra en el ícono del capítulo.',
  'Para quien termina antes: **MEJORAS ✦** al final de la guía. 3 de SQL (aparecen al cerrar BALANCEAR: GROUP BY y AVG, tabla gritos, UPDATE con WHERE) y 3 de Python (aparecen con carta() andando). Son opcionales y no dan poder: dan un radar en la mesa, un grito en la arena y una frase en la muestra.',
  'Los pasos 7 y 8 piden **carta() y revisar() juntas en el mismo código**, ejecutadas en una sola tanda. Si a alguien no le quedan los dos ✓, proyectá el código completo del paso "Juntar carta() y revisar()".',
  'Para publicar no hace falta dibujar. Si el 15/12 falta tiempo, primero publicar y el dibujo después.',
  'Torneo Mañana vs Tarde (16 y 17/12): botón "Correr torneo" en el panel, con los mazos publicados. Se proyecta el marcador por equipo, nunca quién quedó último.',
  'Muestra (18/12): "Exportar muestra" en el panel al terminar la clase del 15/12 (y de nuevo si alguien vuelve a publicar), y probar /muestra sin wifi en la PC del stand. Ese día pelean contra el Arquitecto.',
]
