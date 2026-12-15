-- ─────────────────────────────────────────────────────────────────────────────
-- PySQLBoss Rush — Mi Avatar (pixel art al lado del nombre)
-- · El docente abre Mi Avatar por aula y elige qué herramientas se ven
--   (lápiz y goma siempre; el resto se prende de a una).
-- · Un avatar por alumno: 16×16 con la paleta fija de las cartas.
-- · Las animaciones compradas van en game_extras.shop, como el resto de la tienda.
-- Run this in Supabase SQL Editor, after 020_area_trabajo.sql. Se puede volver
-- a correr entero: no borra datos.
-- ─────────────────────────────────────────────────────────────────────────────
BEGIN;

-- El docente abre Mi Avatar por aula y elige qué herramientas se ven.
ALTER TABLE aulas
  ADD COLUMN IF NOT EXISTS avatar_habilitado   BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS avatar_herramientas TEXT[]  NOT NULL DEFAULT '{lapiz,goma}';

-- Un avatar por alumno: 16×16, un carácter por casilla ('.' = transparente).
CREATE TABLE IF NOT EXISTS avatares (
  user_id     UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  pixeles     TEXT NOT NULL CHECK (char_length(pixeles) = 256 AND pixeles ~ '^[0-9a-z.]+$'),
  cuadro2     TEXT CHECK (cuadro2 IS NULL OR (char_length(cuadro2) = 256 AND cuadro2 ~ '^[0-9a-z.]+$')),
  animacion   TEXT NOT NULL DEFAULT 'quieto' CHECK (char_length(animacion) <= 30),
  oculto      BOOLEAN NOT NULL DEFAULT FALSE,   -- lo maneja solo el docente
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE avatares ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "avatar_propio"     ON avatares;
DROP POLICY IF EXISTS "avatar_visibles"   ON avatares;
DROP POLICY IF EXISTS "avatar_insert"     ON avatares;
DROP POLICY IF EXISTS "avatar_update"     ON avatares;
DROP POLICY IF EXISTS "avatar_admin"      ON avatares;
CREATE POLICY "avatar_propio"   ON avatares FOR SELECT USING (user_id = auth.uid());
-- Los avatares no ocultos los ve cualquiera con cuenta (arena, raids, torneo entre turnos).
CREATE POLICY "avatar_visibles" ON avatares FOR SELECT USING (auth.role() = 'authenticated' AND NOT oculto);
CREATE POLICY "avatar_insert"   ON avatares FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "avatar_update"   ON avatares FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "avatar_admin"    ON avatares FOR ALL USING (is_admin());

-- El alumno no puede cambiar "oculto": lo deja como estaba.
CREATE OR REPLACE FUNCTION avatares_oculto_guard() RETURNS TRIGGER AS $$
BEGIN
  IF NOT is_admin() THEN
    IF TG_OP = 'INSERT' THEN NEW.oculto := FALSE;
    ELSE NEW.oculto := OLD.oculto; END IF;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS avatares_oculto_trg ON avatares;
CREATE TRIGGER avatares_oculto_trg BEFORE INSERT OR UPDATE ON avatares
  FOR EACH ROW EXECUTE FUNCTION avatares_oculto_guard();

COMMIT;

-- Verificación (solo lectura): tienen que salir las 2 columnas y la tabla.
SELECT column_name, data_type, column_default FROM information_schema.columns
WHERE table_name = 'aulas' AND column_name LIKE 'avatar_%';
SELECT count(*) AS avatares FROM avatares;
