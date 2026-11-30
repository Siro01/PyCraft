# Plan: los Monigotes del proyecto final

Un monigote al cerrar cada etapa de AreaTrabajo (CREAR, BALANCEAR, PROGRAMAR). Es una pelea corta, de 3 ataques, con la misma lógica que el Arquitecto: **solo el código tipeado hace daño**.

La diferencia con un jefe común: **los ejercicios se hacen sobre el mazo del alumno**. Las respuestas salen de sus cartas, así que al monigote "se le gana con tus cartas" sin que las cartas reemplacen escribir.

La etapa PELEAR no lleva monigote: ya tiene su pelea, el paso 9 contra la CPU.

## Cómo se juega

1. Cuando una etapa pasa a ✓, aparece el monigote de esa etapa en la ventana de AreaTrabajo, en el lugar de la guía. Se puede posponer ("después"). Queda un ícono pixel chico en el capítulo para volver a pelearlo.
2. El monigote tira 3 ataques, uno por vez. Cada ataque es una consigna corta para resolver con el mazo propio (SQL en las dos primeras etapas, Python con `mi_reino()` en la tercera).
3. Si el código está bien, **una carta del alumno se da vuelta y le pega** (se reusa `CartaVolteo`). Es la carta que devolvió su consulta: la más fuerte, la que buscó con `WHERE`… El espectáculo es con sus cartas, pero el daño lo hace el código.
4. Si el código está mal, Rodolfo explica con calma (`friendly-error`). No se pierde vida, diamantes ni progreso.
5. Al tercer golpe el monigote se desarma y queda la marca `mono-crear` / `mono-balancear` / `mono-programar` en `area_proyectos.pasos`. Es JSONB, así que **no hace falta migración**.

**No bloquea nada**: PUBLICAR sigue pidiendo los pasos 1 a 9, como hoy. El monigote es un cierre de etapa, no un peaje (el progreso del alumno es sagrado).

## Los tres monigotes

Los tres usan el **muñeco de práctica de la Biblioteca** (`DUMMY` / `DUMMY_KO` en `components/game/biblioteca/LibrarySprites.tsx`), con el mismo golpe y la misma caída. Así los chicos lo reconocen.

| Etapa | Monigote | Ataque 1 | Ataque 2 | Ataque 3 |
|---|---|---|---|---|
| CREAR | **Monigote de Paja** | "¿Cuántas cartas tenés?" → `SELECT COUNT(*) FROM cartas` | "Mostrame las de un color que tengas" → `SELECT … WHERE color = '…'` | "Mostrame tu columna inventada" → `SELECT nombre, <su columna> FROM cartas` |
| BALANCEAR | **Monigote Balanza** | "¿Cuánto suma tu mazo?" → `SUM(poder)` (tiene que dar ≤ 30) | "Demostrame que no tenés cartas rotas" → un `WHERE` de rotas que devuelva 0 filas | "¿Cuál es tu carta más fuerte?" → `ORDER BY poder DESC` (pega esa carta) |
| PROGRAMAR | **Monigote Robot** | `print(carta(mazo[0]))` con su `carta()` | Un `for` con `revisar()` que imprime cuántas están OK (tiene que dar 6) | La barra de poder de la más fuerte: `"#" * fila["poder"]` |

## Cómo se valida (lo nuevo)

El Arquitecto compara la salida contra un `expectedOutput` fijo (`executor/index.ts:40`). Acá no alcanza, porque cada mazo da otra respuesta. Cada ataque trae:

- `referencia`: la consulta o el código correcto. Se corre sobre el reino del alumno para sacar la salida esperada de **su** mazo.
- `chequeo` (opcional): una función sobre el resultado, para consignas abiertas ("un color que tengas": todas las filas tienen el mismo color y hay al menos una).
- `pide`: palabras clave obligatorias (`WHERE`, `SUM`, `for`), para que no se pueda "pegar" con otra consulta que dé lo mismo.

Para SQL se usa sql.js sobre el reino reproducido, y para Python, Pyodide con `reino.db` de solo lectura. Las dos cosas ya están en AreaTrabajo.

## Dónde vive

| Pieza | Archivo |
|---|---|
| Datos de los 3 monigotes y sus ataques | `lib/game/cartas/monigotes.ts` (nuevo) |
| Validación contra el mazo propio | `lib/game/cartas/monigotes-check.ts` (nuevo), reusa `sql-runner` y `pyodide-runner` |
| Arte | El muñeco de la Biblioteca (`LibrarySprites.tsx`), sin dibujo nuevo |
| Pelea | `components/game/area/MonigoteFight.tsx` (nuevo), con `AsciiArtCanvas` + `CartaVolteo` + `MascotGuide` |
| Disparo al completar la etapa, e ícono en el capítulo | `components/game/area/AreaTrabajoApp.tsx` |
| Marca en el panel | `app/admin/windows/AreaTrabajoWindow.tsx` (un tilde chico por monigote) |
| Mención en la guía del docente | `lib/game/cartas/paso-a-paso.ts` |
| Tests | `tests/cartas/monigotes.test.ts`: los 3 ataques de cada monigote pasan con el mazo "Robots de Chatarra" y fallan con respuestas trampa |

**No se reusa `CombatArena`**: está atado a jefes del mapa, ítems, diamantes y progreso de batalla. Un monigote no tiene que contar como jefe vencido. La pelea nueva es chica y vive dentro de AreaTrabajo.

## Fases

1. ✓ **Motor + Monigote de Paja**: datos, validación, `MonigoteFight`, disparo en CREAR y tests. Prueba en `/dev/area-trabajo`.
2. ✓ **Balanza y Robot**: los otros dos (mismo muñeco, otros ataques).
3. **Panel y guía**: tilde en areatrabajo.exe y una línea en "Las cartas, paso a paso".

## Calendario

Mañana (1/12) es el Proyecto 3 y la mayoría ya pasó CREAR, BALANCEAR y PROGRAMAR. Por eso, quien ya tenga una etapa en ✓ ve su monigote como pendiente (ícono en el capítulo), no de golpe.

Meta: que esté para **la clase del Arquitecto (2 y 3/12)**, que es para ponerse al día. Quien ya publicó pelea los monigotes, y quien no, termina su mazo.
