// Las preguntas de la Fiesta de despedida (el «kahoot» de PyCraft).
//
// Repasan todo el taller: Python (Acto I), SQL (Acto II), Python + SQL
// (Acto III y el proyecto de cartas) y los chistes internos de la clase.
// El orden ya viene mezclado: cualquier partida corta (las primeras N) toca
// de todo un poco. La última siempre es la de despedida, donde todas las
// respuestas valen.
//
// `dice` es lo que cuenta Rodolfo (el presentador) cuando se revela la
// respuesta: corto, con calma, para leer en voz alta en el proyector.

export type TemaPregunta = 'python' | 'sql' | 'mixto' | 'taller'

export interface Pregunta {
  id: string
  tema: TemaPregunta
  texto: string
  /** Código para leer (se muestra en un bloque aparte). */
  codigo?: string
  /** 2 a 4 opciones. */
  opciones: string[]
  /** Índice de la correcta, o 'todas' (la de despedida: todos suman). */
  correcta: number | 'todas'
  /** Tiempo para contestar. */
  segundos: number
  /** Lo que dice Rodolfo al revelar. */
  dice: string
}

/** Lo que viaja a las pantallas de los chicos mientras se contesta (sin la correcta). */
export type PreguntaPublica = Omit<Pregunta, 'correcta' | 'dice'>

export const publica = ({ correcta: _c, dice: _d, ...resto }: Pregunta): PreguntaPublica => resto

const CORTA = 20
const CON_CODIGO = 30

export const PREGUNTAS: Pregunta[] = [
  {
    id: 'profe-profe',
    tema: 'taller',
    texto: 'Un alumno grita: «¡PROFE, PROFE!». El profe contesta: «¿QUÉ?». ¿Qué remata el alumno?',
    opciones: ['¡SO!', '¡Se me borró todo!', '¡Nada, nada!', '¡print!'],
    correcta: 0,
    segundos: CORTA,
    dice: '¡QUE-SO! El chiste más viejo del taller... y todavía funciona.',
  },
  {
    id: 'variable-caja',
    tema: 'python',
    texto: 'En el taller dijimos que una variable es como...',
    opciones: ['Una caja con nombre, donde guardás algo', 'Un semáforo', 'Una fábrica de alfajores', 'Un dragón rojo'],
    correcta: 0,
    segundos: CORTA,
    dice: 'Una caja con etiqueta: el nombre va afuera y el valor va adentro.',
  },
  {
    id: 'caja-suma',
    tema: 'python',
    texto: '¿Qué muestra este código?',
    codigo: 'caja = 5\ncaja = caja + 3\nprint(caja)',
    opciones: ['8', '5', '53', 'caja + 3'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'Sacamos el 5 de la caja, le sumamos 3 y guardamos el 8 en la misma caja.',
  },
  {
    id: 'select-crear',
    tema: 'sql',
    texto: '¿Qué orden de SQL crea una tabla nueva?',
    opciones: ['CREATE TABLE', 'INSERT INTO', 'SELECT', 'DELETE'],
    correcta: 0,
    segundos: CORTA,
    dice: 'CREATE TABLE arma la tabla vacía, con sus columnas. Como el Constructor del Vacío.',
  },
  {
    id: 'semaforo',
    tema: 'python',
    texto: 'if / elif / else es como un semáforo. ¿Qué muestra esto?',
    codigo: 'color = "amarillo"\nif color == "verde":\n    print("avanzá")\nelif color == "amarillo":\n    print("despacio")\nelse:\n    print("frená")',
    opciones: ['despacio', 'avanzá', 'frená', 'despacio y frená'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'Como en el semáforo, se prende una sola luz: entra en la primera rama que se cumple y listo.',
  },
  {
    id: 'alfajor-parametros',
    tema: 'python',
    texto: 'Una función es como la fábrica de alfajores Guaymallén. ¿Qué son los parámetros?',
    opciones: ['Los ingredientes que le das', 'La caja donde vienen', 'El camión que los reparte', 'El cartel de la fábrica'],
    correcta: 0,
    segundos: CORTA,
    dice: 'Entran ingredientes (los parámetros) y sale un alfajor. Los mejores de Mendoza, dice el profe.',
  },
  {
    id: 'texto-mas-texto',
    tema: 'python',
    texto: '¿Qué muestra este código?',
    codigo: 'print("5" + "3")',
    opciones: ['53', '8', 'Un error', '5 + 3'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'Entre comillas son textos: los textos no se suman, se pegan uno al lado del otro.',
  },
  {
    id: 'insert',
    tema: 'sql',
    texto: '¿Qué orden agrega una fila nueva a una tabla?',
    opciones: ['INSERT INTO', 'CREATE TABLE', 'UPDATE', 'ORDER BY'],
    correcta: 0,
    segundos: CORTA,
    dice: 'INSERT INTO mete una fila nueva. CREATE arma la tabla, INSERT la llena.',
  },
  {
    id: 'oink-for',
    tema: 'python',
    texto: '¿Cuántas veces dice «¡oink!»?',
    codigo: 'for i in range(3):\n    print("¡oink!")',
    opciones: ['3', '2', '4', 'Infinitas'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: '¡Oink, oink, oink! range(3) da 0, 1 y 2: tres vueltas.',
  },
  {
    id: 'alfajor-return',
    tema: 'python',
    texto: 'En la fábrica de alfajores, ¿qué es el return?',
    opciones: ['El alfajor que sale terminado', 'La máquina apagada', 'El dulce de leche que sobra', 'La receta en un papel'],
    correcta: 0,
    segundos: CORTA,
    dice: 'return es lo que la fábrica te devuelve: el alfajor listo para comer.',
  },
  {
    id: 'where',
    tema: 'sql',
    texto: '¿Qué hace esta consulta?',
    codigo: 'SELECT nombre FROM cartas\nWHERE poder > 5;',
    opciones: ['Muestra los nombres de las cartas con poder mayor a 5', 'Borra las cartas con poder 5', 'Muestra todas las cartas', 'Le suma 5 al poder'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'El WHERE es el colador: solo pasan las filas que cumplen la condición. El Oráculo lo sabía.',
  },
  {
    id: 'lista-cero',
    tema: 'python',
    texto: '¿Qué muestra este código?',
    codigo: 'mochila = ["pico", "espada", "pan"]\nprint(mochila[0])',
    opciones: ['pico', 'espada', 'pan', 'Un error'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'Las listas empiezan a contar desde el 0. El primero de la mochila es el pico.',
  },
  {
    id: 'rodolfo',
    tema: 'taller',
    texto: '¿Cómo se llama el cerdito que te explica los errores con calma?',
    opciones: ['Rodolfo', 'Guaymallén', 'El Golem', 'Pepe'],
    correcta: 0,
    segundos: CORTA,
    dice: 'Ese soy yo. Y hoy, con gorrito de fiesta.',
  },
  {
    id: 'semaforo-else',
    tema: 'python',
    texto: 'En el semáforo del if: si es verde avanzás, si es amarillo vas despacio... ¿qué atrapa el else?',
    opciones: ['Todo lo demás', 'Solo el verde', 'Nada, el else no hace falta', 'Primero el else y después el if'],
    correcta: 0,
    segundos: CORTA,
    dice: 'El else atrapa todo lo que no entró en los if y elif de arriba. Es la luz de "si no, frená".',
  },
  {
    id: 'order-desc',
    tema: 'sql',
    texto: '¿Cómo ordenás las cartas de MAYOR a menor poder?',
    opciones: ['ORDER BY poder DESC', 'ORDER BY poder ASC', 'WHERE poder DESC', 'SORT poder'],
    correcta: 0,
    segundos: CORTA,
    dice: 'DESC es de mayor a menor. Sin nada (o con ASC), va de menor a mayor.',
  },
  {
    id: 'dicc',
    tema: 'python',
    texto: '¿Qué muestra este código?',
    codigo: 'item = {"nombre": "espada", "poder": 7}\nprint(item["poder"])',
    opciones: ['7', 'poder', 'espada', 'Un error'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'En un diccionario buscás por la llave: la llave "poder" guarda un 7.',
  },
  {
    id: 'count',
    tema: 'sql',
    texto: 'Tu tabla cartas tiene 6 filas. ¿Qué devuelve esto?',
    codigo: 'SELECT COUNT(*) FROM cartas;',
    opciones: ['6', '1', 'Los nombres de las 6 cartas', 'Un error'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'COUNT cuenta filas. Seis cartas, un 6. El Contador de Almas estaría orgulloso.',
  },
  {
    id: 'alfajor-def',
    tema: 'python',
    texto: '¿Qué muestra este código?',
    codigo: 'def alfajor(relleno):\n    return "alfajor de " + relleno\n\nprint(alfajor("dulce de leche"))',
    opciones: ['alfajor de dulce de leche', 'alfajor de relleno', 'relleno', 'No muestra nada'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'Le pasamos "dulce de leche" como ingrediente y la fábrica devuelve el alfajor terminado.',
  },
  {
    id: 'delete-sin-where',
    tema: 'sql',
    texto: '¿Qué pasa si escribís DELETE FROM cartas; sin WHERE?',
    opciones: ['Se borran TODAS las cartas', 'Se borra la última', 'No pasa nada', 'Se borra la tabla y se vuelve a crear'],
    correcta: 0,
    segundos: CORTA,
    dice: 'El Falsificador te avisó: un DELETE sin WHERE se lleva todo puesto. Siempre con WHERE.',
  },
  {
    id: 'guaymallen',
    tema: 'taller',
    texto: 'Según el profe, ¿cuáles son los mejores alfajores de Mendoza?',
    opciones: ['Los Guaymallén', 'Los de la máquina del pasillo', 'Los de maicena de la abuela', 'Los que trae el Mercader'],
    correcta: 0,
    segundos: CORTA,
    dice: 'Guaymallén. No se discute: es palabra del profe.',
  },
  {
    id: 'tipo-float',
    tema: 'python',
    texto: '¿De qué tipo es el número 3.5?',
    opciones: ['float (con coma)', 'int (entero)', 'str (texto)', 'bool (verdadero o falso)'],
    correcta: 0,
    segundos: CORTA,
    dice: 'Los números con coma son float. Los enteros, int. Ojo: en Python la coma se escribe con punto.',
  },
  {
    id: 'group-by',
    tema: 'sql',
    texto: 'Querés contar cuántas cartas hay de CADA color. ¿Qué te falta?',
    codigo: 'SELECT color, COUNT(*) FROM cartas\n______ ;',
    opciones: ['GROUP BY color', 'ORDER BY color', 'WHERE color', 'DELETE color'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'GROUP BY arma una pila por color y COUNT cuenta cada pila. Sin GROUP BY no hay victoria.',
  },
  {
    id: 'sql-maquina',
    tema: 'mixto',
    texto: 'En El Nexo, ¿con qué máquina le habla Python a la base de datos?',
    opciones: ['sql()', 'print()', 'input()', 'conectar()'],
    correcta: 0,
    segundos: CORTA,
    dice: 'sql() es el puente: le das la consulta entre comillas y te devuelve las filas.',
  },
  {
    id: 'range-1-4',
    tema: 'python',
    texto: '¿Qué números recorre range(1, 4)?',
    opciones: ['1, 2 y 3', '1, 2, 3 y 4', '0, 1, 2 y 3', 'Solo el 4'],
    correcta: 0,
    segundos: CORTA,
    dice: 'Arranca en el primero y frena ANTES del último. El 4 se queda afuera.',
  },
  {
    id: 'update',
    tema: 'sql',
    texto: '¿Qué orden cambia el poder de una carta que ya existe?',
    opciones: ['UPDATE', 'INSERT INTO', 'CREATE TABLE', 'COUNT'],
    correcta: 0,
    segundos: CORTA,
    dice: 'UPDATE cambia lo que ya está. Con WHERE, así cambia solo la carta que querés.',
  },
  {
    id: 'profe-que',
    tema: 'taller',
    texto: 'Completá el diálogo más famoso del taller: «¡PROFE, PROFE!» — «¿QUÉ?» — «¡SO!». ¿Qué se formó?',
    opciones: ['QUESO', 'QUESOFT', 'PROFESO', 'Un SyntaxError'],
    correcta: 0,
    segundos: CORTA,
    dice: 'QUE + SO = QUESO. Rodolfo no se ríe. Bueno, un poquito sí.',
  },
  {
    id: 'syntax',
    tema: 'python',
    texto: 'Te olvidaste de cerrar una comilla: print("hola). ¿Qué error aparece?',
    opciones: ['SyntaxError', 'NameError', 'ZeroDivisionError', 'Ninguno, anda igual'],
    correcta: 0,
    segundos: CORTA,
    dice: 'SyntaxError: Python no entiende cómo está escrito. Se arregla cerrando la comilla.',
  },
  {
    id: 'mi-reino',
    tema: 'mixto',
    texto: '¿Qué te deja leer mi_reino() desde Python?',
    opciones: ['Tu propio mazo de cartas', 'Los mazos de todo el aula', 'La contraseña del profe', 'Internet'],
    correcta: 0,
    segundos: CORTA,
    dice: 'mi_reino() abre tu reino solo para leer: tu tabla cartas, tal cual la armaste.',
  },
  {
    id: 'name-error',
    tema: 'python',
    texto: '¿Qué pasa con este código?',
    codigo: 'cajita = 10\nprint(cajota)',
    opciones: ['NameError: cajota no existe', 'Muestra 10', 'Muestra cajota', 'SyntaxError'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'Guardamos en cajita y pedimos cajota: esa caja no existe. Los nombres tienen que coincidir.',
  },
  {
    id: 'arquitecto',
    tema: 'taller',
    texto: '¿Quién es el jefe final, el que diseñó el mundo?',
    opciones: ['El Arquitecto', 'El Nexo', 'La Hydra', 'Rodolfo'],
    correcta: 0,
    segundos: CORTA,
    dice: 'El Arquitecto. Y ustedes lo enfrentaron con sus propias cartas.',
  },
  {
    id: 'avg',
    tema: 'sql',
    texto: '¿Qué función de SQL calcula el promedio?',
    opciones: ['AVG', 'SUM', 'COUNT', 'MAX'],
    correcta: 0,
    segundos: CORTA,
    dice: 'AVG es el promedio (average, en inglés). SUM suma, COUNT cuenta.',
  },
  {
    id: 'and',
    tema: 'python',
    texto: '¿Qué muestra este código?',
    codigo: 'print(10 > 3 and 2 > 5)',
    opciones: ['False', 'True', '10', 'Un error'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'and pide que se cumplan LAS DOS. 10 > 3 sí, pero 2 > 5 no: False.',
  },
  {
    id: 'len',
    tema: 'python',
    texto: '¿Qué muestra este código?',
    codigo: 'mazo = ["dragón", "gato", "golem", "slime"]\nprint(len(mazo))',
    opciones: ['4', '3', '5', 'dragón'],
    correcta: 0,
    segundos: CON_CODIGO,
    dice: 'len cuenta cuántas cosas hay en la lista: cuatro cartas.',
  },
  {
    id: 'despedida',
    tema: 'taller',
    texto: 'Última pregunta: ¿quién aprendió a programar en Python y SQL este año?',
    opciones: ['¡Yo!', '¡Yo también!', '¡Todo el aula!', '¡Hasta Rodolfo!'],
    correcta: 'todas',
    segundos: CORTA,
    dice: 'Todas valen, porque es verdad. Gracias por este año, programadores. ¡Fue un honor!',
  },
]

/** La de despedida va siempre al final de la partida. */
export const PREGUNTA_FINAL_ID = 'despedida'

/** Arma la lista de la partida: las primeras `cantidad` (mezcladas de antes) + la de despedida. */
export function preguntasDePartida(cantidad: number | 'todas'): Pregunta[] {
  const sinFinal = PREGUNTAS.filter((p) => p.id !== PREGUNTA_FINAL_ID)
  const final = PREGUNTAS.find((p) => p.id === PREGUNTA_FINAL_ID)!
  const n = cantidad === 'todas' ? sinFinal.length : Math.max(1, Math.min(sinFinal.length, cantidad))
  return [...sinFinal.slice(0, n), final]
}

/**
 * Mezcla las opciones de una pregunta (si no, la correcta sería siempre la
 * primera). Determinístico por id: todos ven el mismo orden y el docente
 * puede recargar sin que cambie.
 */
export function mezclarOpciones(p: Pregunta): Pregunta {
  if (p.correcta === 'todas') return p
  let h = 2166136261
  for (const ch of p.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const orden = p.opciones.map((_, i) => i)
  for (let i = orden.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0
    const j = h % (i + 1)
    ;[orden[i], orden[j]] = [orden[j], orden[i]]
  }
  return { ...p, opciones: orden.map((i) => p.opciones[i]), correcta: orden.indexOf(p.correcta) }
}
