# Plan: más monigotes de práctica y duelos de mazos entre alumnos

Para los chicos que terminan rápido el proyecto final (Arena de Cartas). Todo tiene que estar antes del Proyecto 3 (9/12) y no puede tocar el torneo (16 y 17/12) ni la muestra (18/12).

## 1. Monigotes de práctica (3 nuevos)

Mismo patrón que los de etapa (`PLAN-MONIGOTES.md`): el muñeco de la Biblioteca, 3 ataques, **solo el código tipeado pega**, la respuesta esperada sale del mazo del alumno, nunca se toca el mazo (solo `SELECT`), y si falla Rodolfo explica sin castigo.

La diferencia: **no cierran una etapa**. Aparecen cuando el alumno terminó CREAR (ya tiene cartas), como una fila de 3 íconos pixel chicos al lado de los monigotes de etapa. Se pueden pelear las veces que quieran. Al vencerlos queda la marca `mono-<id>` en `area_proyectos.pasos` (JSONB, **sin migración**).

| Monigote | Tema (jefe) | Ataque 1 | Ataque 2 | Ataque 3 |
|---|---|---|---|---|
| **Contador** | COUNT · SUM · AVG · GROUP BY (9) | Cuántas cartas de cada color: `GROUP BY color` | El poder promedio: `AVG(poder)` | El poder de cada rareza: `SUM(poder) … GROUP BY rareza` |
| **Detective** | WHERE · ORDER BY · LIKE · BETWEEN · LIMIT (8) | Las de poder entre 3 y 6: `BETWEEN` | Las que empiezan con una letra que tengas: `LIKE 'T%'` | Tus 2 más débiles: `ORDER BY poder LIMIT 2` |
| **Mago** | Python: for, if, funciones (3 a 5, 11) | Sumá el poder con un `for` | Una función `es_fuerte(fila)` y contá cuántas lo son | La carta más débil, buscada con un `for` y un `if` |

Los SQL comparan sin importar el orden de las filas cuando la consigna no pide orden. Con empates (dos cartas con el mismo poder), vale cualquiera.

## 2. Duelos de mazos en vivo (decidido con el docente, 8/12)

Decisiones: **en vivo** (los dos conectados), rival elegido de una **lista o al azar**, **amistoso o retarse por diamantes**, **solo alias y sin tabla de posiciones**.

- Se pelea con el **mazo publicado** (paso 10) de cada uno: el servidor lo lee y lo valida con `REGLAS`, así nadie entra con un mazo trucho cuando hay diamantes en juego. Si cambiás tu mazo, volvé a publicar.
- En AreaTrabajo, al lado de la arena de prueba, un botón **Duelo** abre la lista de compañeros del aula que publicaron (alias y título del mazo; si no puso alias, "Sin alias"). Se elige uno o "al azar", y amistoso, 5 o 10 diamantes.
- El retado tiene 60 s para aceptar (le aparece un aviso en su AreaTrabajo). Un duelo a la vez.
- Cada ronda los dos eligen **en secreto** (el servidor guarda la elección y la muestra recién cuando eligieron los dos). 30 s por ronda: si alguien no elige, juega su carta más fuerte. Se ven las dos manos, como contra la CPU. Rendirse da la victoria al otro.
- Se reusa `ArenaCartas` (un lado nuevo `remoto`) y `jugarRonda` de `REGLAS`; el servidor reproduce la partida con el mismo motor.
- **Diamantes**: con los mismos topes que la Arena PvP (saldo real calculado en el servidor, tope de pérdida diaria compartido con la arena y 3 retos por diamantes por pareja y día; con el docente o la cuenta de prueba, solo amistosos). Se anotan en `arena_ledger` (motivo `duelo_cartas`), que el juego ya suma.
- **Privacidad**: solo alias; no hay historial ni conteo de victorias a la vista.
- Sin cuenta (`/dev/area-trabajo`): un compañero de mentira (mazos de la CPU) que acepta y juega solo, con la misma lógica.
- **Migración `022_duelos_cartas.sql`** (la corre el docente): tablas `cartas_duelos` y `cartas_duelo_jugadas` (esta última sin acceso desde el navegador), columna `duelo_cartas_id` en `arena_ledger` y la función que cierra el duelo y anota los diamantes. No borra ni cambia datos.
- Sin tiempo real de Supabase: el navegador pregunta cada 2 s mientras hay duelo (cada 6 s para ver si te retaron).

## Dónde vive

| Pieza | Archivo |
|---|---|
| Monigotes de práctica | `lib/game/cartas/monigotes.ts` (`PRACTICA`), misma `MonigoteFight` |
| Lógica del duelo (pura: mazo desde la foto, rondas, tiempo, vista de cada uno) | `lib/game/cartas/duelos.ts` |
| Servidor | `app/api/cartas-duelo/route.ts`, `supabase/migrations/022_duelos_cartas.sql` |
| Pantalla | `components/game/area/DueloCartas.tsx` + `ArenaCartas` (lado `remoto`) |
| Pantalla | `components/game/area/AreaTrabajoApp.tsx` (íconos y botón Duelo) |
| Tests | `tests/cartas/practica.test.ts`, `tests/cartas/duelos.test.ts` |
