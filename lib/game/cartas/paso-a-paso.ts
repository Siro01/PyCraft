// ─── Las cartas, paso a paso: la versión corta para el docente ─────────────
// Una página de la Planificación, antes del Arquitecto, que cuenta en
// palabras simples qué hace el alumno para armar su mazo, de la clase del
// jefe 8 hasta publicarlo. El detalle clase por clase (qué proyectar, si se
// traban, qué mirar en el panel) sigue en PLAN_FINAL.TXT del panel docente;
// los códigos de ejemplo salen de ahí, así hay un solo mazo de ejemplo.

import { PLAN_FINAL, VALORES_VALIDOS, type CodigoPlan, type LugarPlan } from './plan-final'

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
}

function ejemploDe(paginaId: string, i: number): CodigoPlan {
  const codigo = PLAN_FINAL.find((p) => p.id === paginaId)?.proyectar[i]
  if (!codigo) throw new Error(`plan-final: no hay código ${i} en ${paginaId}`)
  return codigo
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
  },
  {
    titulo: 'Cargar las 6 cartas',
    donde: 'Mi Reino',
    cuando: 'Clases de los jefes 8 y 9',
    hacen: `Cargan sus cartas con \`INSERT\` hasta tener 6 justas. El poder va de 1 a 10, la rareza solo puede ser ${VALORES_VALIDOS.rareza} y el color ${VALORES_VALIDOS.color}.`,
    ejemplo: ejemploDe('jefe-8', 1),
    listo: '`SELECT COUNT(*) FROM cartas` da 6.',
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
  },
  {
    titulo: 'Leer el mazo desde Python',
    donde: 'Patio de prácticas',
    cuando: 'Clase del jefe 11',
    hacen: 'En el Patio, en modo Python, leen su mazo con `mi_reino()` y lo recorren con un `for`. Es igual a la máquina `sql()` del Nexo, pero trae SUS cartas.',
    ejemplo: ejemploDe('jefe-11', 0),
    listo: 'Ven sus 6 cartas impresas en la consola del Patio.',
  },
  {
    titulo: 'Balancear: arreglar las cartas rotas',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 1',
    hacen: 'Buscan las cartas que se pasan del tope de su rareza (común 5, rara 7, épica 9, legendaria 10) y dejan la suma de poder del mazo en 30 o menos.',
    ejemplo: ejemploDe('proyecto-1', 1),
    listo: 'La guía de AreaTrabajo marca CREAR ✓ y BALANCEAR ✓.',
  },
  {
    titulo: 'Programar la carta y el revisor',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 2',
    hacen: 'Completan los huecos de dos funciones de Python: `carta(fila)`, que dibuja la carta en texto, y `revisar(fila)`, que dice si una carta cumple las reglas.',
    listo: 'La guía de AreaTrabajo marca PROGRAMAR ✓.',
  },
  {
    titulo: 'Dibujar, probar y publicar',
    donde: 'AreaTrabajo',
    cuando: 'Proyecto 3',
    hacen: 'Dibujan el frente de cada carta, juegan una partida de prueba contra la CPU con ⚔ PROBAR y publican el mazo para la muestra.',
    listo: 'El mazo aparece publicado en areatrabajo.exe del panel.',
  },
]

/** Antes de cada etapa: lo que el docente tiene que tener listo. */
export const AVISOS_CARTAS: string[] = [
  'Antes del Proyecto 1, abrí el proyecto para cada aula en aulas.exe (columna Proyecto). Sin eso, los chicos no ven areatrabajo.exe.',
  'En la clase del Arquitecto pelean contra el jefe y, quien todavía no publicó, termina en AreaTrabajo.',
  'Qué proyectar en cada clase y qué hacer si se traban: PLAN_FINAL.TXT, en el panel.',
]
