-- ─────────────────────────────────────────────────────────────────────────────
-- PySQLBoss Rush — Arreglo de Mi Avatar: los avatares no se guardaban
-- · La regla de la 021 pedía `~ '^[0-9a-z.]{256}$'`, pero Postgres no acepta
--   repeticiones de más de 255 en una expresión regular: la tabla se creó
--   bien, pero CADA guardado fallaba ("invalid repetition count").
-- · Se reemplaza por: largo exacto de 256 y solo caracteres de la paleta.
-- · La tabla `avatares` está vacía (ningún guardado pudo entrar): no se toca
--   ningún dato. Los dibujos siguen en el navegador de cada PC y se suben
--   solos la próxima vez que el alumno entra con su cuenta.
-- Run this in Supabase SQL Editor, after 022_duelos_cartas.sql. Se puede volver
-- a correr entero.
-- ─────────────────────────────────────────────────────────────────────────────
BEGIN;

-- Se sacan SOLO las reglas de `pixeles` y `cuadro2` (sea cual sea su nombre).
DO $$
DECLARE c RECORD;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'avatares'::regclass AND contype = 'c'
      AND (pg_get_constraintdef(oid) ILIKE '%pixeles%' OR pg_get_constraintdef(oid) ILIKE '%cuadro2%')
  LOOP
    EXECUTE format('ALTER TABLE avatares DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE avatares
  ADD CONSTRAINT avatares_pixeles_check
    CHECK (char_length(pixeles) = 256 AND pixeles ~ '^[0-9a-z.]+$'),
  ADD CONSTRAINT avatares_cuadro2_check
    CHECK (cuadro2 IS NULL OR (char_length(cuadro2) = 256 AND cuadro2 ~ '^[0-9a-z.]+$'));

COMMIT;

-- Verificación (solo lectura): tienen que salir las 2 reglas nuevas, y la
-- prueba de abajo tiene que dar "true" (antes daba error).
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE conrelid = 'avatares'::regclass AND contype = 'c';
SELECT char_length(repeat('.', 256)) = 256 AND repeat('.', 256) ~ '^[0-9a-z.]+$' AS formato_ok;
