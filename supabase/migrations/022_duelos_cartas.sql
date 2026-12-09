-- 022 · Duelos de mazos en vivo (proyecto final, Arena de Cartas)
--
-- Dos alumnos del mismo aula pelean con sus mazos publicados, en vivo.
-- Amistoso o retándose por diamantes (5 o 10), con los mismos topes que la
-- Arena PvP. Plan: PLAN-DUELOS-Y-PRACTICA.md.
--
-- · cartas_duelos: un duelo (quién, cuántos diamantes, la foto de cada mazo, resultado).
-- · cartas_duelo_jugadas: la carta que eligió cada uno en cada ronda. Es
--   secreta hasta que eligen los dos, así que el navegador no la puede leer:
--   todo pasa por /api/cartas-duelo (service role).
-- · arena_ledger.duelo_cartas_id: los diamantes del duelo van a la misma
--   tabla que ya suma el juego (motivo 'duelo_cartas').
--
-- No borra ni cambia datos existentes. Se puede correr más de una vez.

BEGIN;

CREATE TABLE IF NOT EXISTS cartas_duelos (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aula_id      UUID REFERENCES aulas(id) ON DELETE SET NULL,
  player_a     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,   -- quien retó
  player_b     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,   -- quien fue retado
  stake        SMALLINT NOT NULL DEFAULT 0 CHECK (stake IN (0, 5, 10)),   -- 0 = amistoso
  status       TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'active', 'finished', 'declined', 'cancelled', 'expired')),
  mazo_a       JSONB,               -- foto del mazo al empezar (alias, título, cartas, dibujos)
  mazo_b       JSONB,
  seed         BIGINT NOT NULL DEFAULT 0,
  ganador      TEXT CHECK (ganador IN ('a', 'b', 'empate')),
  motivo       TEXT CHECK (motivo IN ('rondas', 'abandono')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at   TIMESTAMPTZ,
  finished_at  TIMESTAMPTZ,
  CHECK (player_a <> player_b)
);

CREATE INDEX IF NOT EXISTS cartas_duelos_a_idx    ON cartas_duelos (player_a, status);
CREATE INDEX IF NOT EXISTS cartas_duelos_b_idx    ON cartas_duelos (player_b, status);
CREATE INDEX IF NOT EXISTS cartas_duelos_aula_idx ON cartas_duelos (aula_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cartas_duelo_jugadas (
  duelo_id   UUID NOT NULL REFERENCES cartas_duelos(id) ON DELETE CASCADE,
  ronda      SMALLINT NOT NULL CHECK (ronda BETWEEN 0 AND 9),
  lado       TEXT NOT NULL CHECK (lado IN ('a', 'b')),
  carta_id   INTEGER NOT NULL,
  auto       BOOLEAN NOT NULL DEFAULT FALSE,   -- no eligió a tiempo: jugó su más fuerte
  at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (duelo_id, ronda, lado)        -- una carta por ronda y por lado (anti doble clic)
);

ALTER TABLE arena_ledger ADD COLUMN IF NOT EXISTS duelo_cartas_id UUID REFERENCES cartas_duelos(id) ON DELETE SET NULL;

-- ─── RLS: cada alumno lee sus duelos; nadie escribe desde el navegador ──────
ALTER TABLE cartas_duelos        ENABLE ROW LEVEL SECURITY;
ALTER TABLE cartas_duelo_jugadas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "read_own_cartas_duelos" ON cartas_duelos;
CREATE POLICY "read_own_cartas_duelos" ON cartas_duelos FOR SELECT USING (auth.uid() IN (player_a, player_b) OR is_admin());
-- cartas_duelo_jugadas: sin policies a propósito (solo la service role).

-- ─── Cerrar un duelo y anotar los diamantes (una sola vez) ──────────────────
CREATE OR REPLACE FUNCTION cartas_duelo_cerrar(p_duelo UUID, p_ganador TEXT, p_motivo TEXT)
RETURNS cartas_duelos AS $$
DECLARE
  d cartas_duelos;
  w UUID;
  l UUID;
BEGIN
  SELECT * INTO d FROM cartas_duelos WHERE id = p_duelo FOR UPDATE;
  IF d.id IS NULL OR d.status <> 'active' THEN RETURN d; END IF;

  UPDATE cartas_duelos
     SET status = 'finished', ganador = p_ganador, motivo = p_motivo, finished_at = NOW()
   WHERE id = p_duelo
  RETURNING * INTO d;

  IF d.stake > 0 AND p_ganador IN ('a', 'b') THEN
    w := CASE WHEN p_ganador = 'a' THEN d.player_a ELSE d.player_b END;
    l := CASE WHEN p_ganador = 'a' THEN d.player_b ELSE d.player_a END;
    INSERT INTO arena_ledger (user_id, duelo_cartas_id, delta, reason)
    VALUES (w, p_duelo, d.stake, 'duelo_cartas'), (l, p_duelo, -d.stake, 'duelo_cartas');
  END IF;

  RETURN d;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Solo el servidor (service role) puede llamarla.
REVOKE ALL ON FUNCTION cartas_duelo_cerrar(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION cartas_duelo_cerrar(UUID, TEXT, TEXT) TO service_role;

COMMIT;

-- Para verificar (solo lectura):
-- SELECT
--   (SELECT COUNT(*) FROM cartas_duelos)        AS duelos,
--   (SELECT COUNT(*) FROM cartas_duelo_jugadas) AS jugadas,
--   EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'arena_ledger' AND column_name = 'duelo_cartas_id') AS columna_ledger,
--   EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'cartas_duelo_cerrar') AS funcion_cerrar;
