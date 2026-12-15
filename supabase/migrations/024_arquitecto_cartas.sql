-- ─────────────────────────────────────────────────────────────────────────────
-- PySQLBoss Rush — El Arquitecto con cartas: interruptor por aula
-- · Agrega aulas.arquitecto_cartas (por defecto TRUE: con cartas).
-- · Con FALSE, esa aula pelea la pelea vieja del Arquitecto.
-- · Sin esta migración la app igual usa la pelea con cartas; solo hace falta
--   para poder apagarla desde aulas.exe.
-- · No borra ni cambia ningún dato: solo suma una columna.
-- Run this in Supabase SQL Editor, after 023_avatares_fix_check.sql. Se puede
-- volver a correr entera.
-- ─────────────────────────────────────────────────────────────────────────────
BEGIN;

ALTER TABLE aulas
  ADD COLUMN IF NOT EXISTS arquitecto_cartas BOOLEAN NOT NULL DEFAULT TRUE;

COMMIT;

-- Verificación (solo lectura): cada aula con su valor (todas en true al principio).
SELECT nombre, turno, arquitecto_cartas FROM aulas ORDER BY nombre;
