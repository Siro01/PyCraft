import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adminClient } from '@/lib/test-student/server'
import { balances, defeatedBy, getArenaCaller, startOfDayAR, type ArenaCaller } from '@/lib/game/arena/server'
import { ARENA_PAIR_DAILY_STAKED, maxStakeFor } from '@/lib/game/arena/rules'
import {
  DUELO, avanzar, ganadorSiSeRinde, mazoDueloDesdeFoto, problemaJugada, vistaDuelo,
  type DueloRow, type Jugada, type LobbyDuelo, type MazoDuelo, type RetoVista, type RivalLista, type Stake,
} from '@/lib/game/cartas/duelos'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'
import type { Lado } from '@/lib/game/cartas/reglas'

// API de los duelos de mazos (Arena de Cartas, en vivo). El navegador nunca
// escribe en las tablas: todo pasa por acá con la service role, y los
// diamantes los anota cartas_duelo_cerrar (022_duelos_cartas.sql) una sola vez.
// La partida se reproduce siempre desde las jugadas con el motor de REGLAS.
//
// GET  ?lista=1&duelo=<id> → LobbyDuelo (retos, duelo en curso, compañeros con mazo publicado).
// POST { accion: 'retar' | 'aceptar' | 'rechazar' | 'cancelar' | 'jugar' | 'rendirse', … }

const err = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status })

const COLS = 'id, aula_id, player_a, player_b, stake, status, mazo_a, mazo_b, seed, started_at, ganador, motivo, created_at'
type Row = DueloRow & { aula_id: string | null; created_at: string }

const venceReto = (r: Row) => Date.parse(r.created_at) + DUELO.invitacionSeg * 1000

async function jugadasDe(admin: SupabaseClient, id: string): Promise<Jugada[]> {
  const { data } = await admin.from('cartas_duelo_jugadas').select('ronda, lado, carta_id, auto, at').eq('duelo_id', id)
  return ((data ?? []) as { ronda: number; lado: Lado; carta_id: number; auto: boolean; at: string }[])
    .map((j) => ({ ronda: j.ronda, lado: j.lado, carta_id: j.carta_id, auto: j.auto, at: Date.parse(j.at) }))
}

/** Pone al día un duelo activo: rondas vencidas (juegan las más fuertes) y cierre. */
async function ponerAlDia(admin: SupabaseClient, row: Row): Promise<Jugada[]> {
  let jugadas = await jugadasDe(admin, row.id)
  if (row.status !== 'active' || !row.mazo_a || !row.mazo_b || !row.started_at) return jugadas
  const av = avanzar(row.mazo_a.cartas, row.mazo_b.cartas, jugadas, Date.parse(row.started_at), Date.now())
  if (av.nuevas.length) {
    await admin.from('cartas_duelo_jugadas').upsert(
      av.nuevas.map((j) => ({ duelo_id: row.id, ronda: j.ronda, lado: j.lado, carta_id: j.carta_id, auto: true, at: new Date(j.at).toISOString() })),
      { onConflict: 'duelo_id,ronda,lado', ignoreDuplicates: true },
    )
    jugadas = await jugadasDe(admin, row.id)
  }
  const fin = avanzar(row.mazo_a.cartas, row.mazo_b.cartas, jugadas, Date.parse(row.started_at), Date.now())
  if (fin.estado.ganador) {
    const { data } = await admin.rpc('cartas_duelo_cerrar', { p_duelo: row.id, p_ganador: fin.estado.ganador, p_motivo: 'rondas' })
    const d = data as Row | null
    if (d) Object.assign(row, { status: d.status, ganador: d.ganador, motivo: d.motivo })
  }
  return jugadas
}

/** Los retos sin respuesta a tiempo pasan a vencidos. */
async function vencerRetos(admin: SupabaseClient, rows: Row[]) {
  const vencidos = rows.filter((r) => r.status === 'pending' && venceReto(r) < Date.now())
  if (!vencidos.length) return
  await admin.from('cartas_duelos').update({ status: 'expired', finished_at: new Date().toISOString() }).in('id', vencidos.map((r) => r.id)).eq('status', 'pending')
  for (const r of vencidos) r.status = 'expired'
}

async function misDuelos(admin: SupabaseClient, meId: string): Promise<Row[]> {
  const { data, error } = await admin.from('cartas_duelos').select(COLS)
    .or(`player_a.eq.${meId},player_b.eq.${meId}`).in('status', ['pending', 'active']).order('created_at', { ascending: false }).limit(10)
  if (error) throw new Error(`${error.message} — ¿ya se corrió la migración 022_duelos_cartas.sql?`)
  const rows = (data ?? []) as Row[]
  await vencerRetos(admin, rows)
  return rows
}

/** La foto publicada de un alumno, como mazo para el duelo (null si no publicó o rompe reglas). */
async function mazoPublicado(admin: SupabaseClient, userId: string): Promise<{ mazo: MazoDuelo | null; aulaId: string | null }> {
  const { data } = await admin.from('area_proyectos').select('aula_id, publicado, publicado_snapshot').eq('user_id', userId).maybeSingle()
  const p = data as { aula_id: string | null; publicado: boolean; publicado_snapshot: FotoPublicada | null } | null
  return { mazo: p?.publicado ? mazoDueloDesdeFoto(p.publicado_snapshot) : null, aulaId: p?.aula_id ?? null }
}

async function aulaAbierta(admin: SupabaseClient, who: ArenaCaller): Promise<string | null> {
  if (who.isAdmin) return null
  if (!who.aulaId) return 'No estás en ningún aula.'
  const { data } = await admin.from('aulas').select('areatrabajo_habilitada').eq('id', who.aulaId).maybeSingle()
  return (data as { areatrabajo_habilitada?: boolean } | null)?.areatrabajo_habilitada === true ? null : 'Tu docente todavía no abrió los duelos.'
}

async function perfil(admin: SupabaseClient, id: string) {
  const { data } = await admin.from('profiles').select('id, role, aula_id, is_test').eq('id', id).maybeSingle()
  return data as { id: string; role: string; aula_id: string | null; is_test: boolean } | null
}

/** Hasta cuántos diamantes se puede retar este alumno hoy (0 = solo amistoso). */
async function maxStakeDe(admin: SupabaseClient, p: { id: string; isAdmin: boolean; isTest: boolean }): Promise<Stake> {
  if (p.isAdmin || p.isTest) return 0
  const money = await balances(admin, [p.id], await defeatedBy(admin, [p.id]))
  const m = money.get(p.id)
  return m ? maxStakeFor(m.balance, m.lostToday) : 0
}

/** ¿Se pueden retar por estos diamantes hoy? Devuelve el motivo si no. */
async function problemaStake(admin: SupabaseClient, a: { id: string; isAdmin: boolean; isTest: boolean }, b: { id: string; isAdmin: boolean; isTest: boolean }, stake: Stake): Promise<string | null> {
  if (stake === 0) return null
  if (!(DUELO.stakes as readonly number[]).includes(stake)) return 'Cantidad de diamantes inválida.'
  if (a.isAdmin || b.isAdmin || a.isTest || b.isTest) return 'Con el docente o la cuenta de prueba solo hay amistosos.'
  if ((await maxStakeDe(admin, a)) < stake) return 'No te alcanzan los diamantes para ese reto (o ya llegaste al tope de hoy).'
  if ((await maxStakeDe(admin, b)) < stake) return 'A tu rival no le alcanzan los diamantes para ese reto hoy.'
  const { count } = await admin.from('cartas_duelos').select('id', { count: 'exact', head: true })
    .gt('stake', 0).in('status', ['active', 'finished']).gte('created_at', startOfDayAR())
    .or(`and(player_a.eq.${a.id},player_b.eq.${b.id}),and(player_a.eq.${b.id},player_b.eq.${a.id})`)
  if ((count ?? 0) >= ARENA_PAIR_DAILY_STAKED) return `Hoy ya se retaron ${ARENA_PAIR_DAILY_STAKED} veces por diamantes. Por hoy, solo amistosos.`
  return null
}

const reto = (r: Row, deA: boolean): RetoVista => {
  const m = deA ? r.mazo_a : r.mazo_b
  return { id: r.id, alias: m?.alias ?? 'Sin alias', titulo: m?.titulo ?? '', stake: r.stake as Stake, vence: venceReto(r) }
}

// ─── GET ───────────────────────────────────────────────────────────────────
export async function GET(request: NextRequest) {
  const me = await getArenaCaller()
  if (!me) return err('No autenticado', 401)
  const admin = adminClient()
  const conLista = request.nextUrl.searchParams.get('lista') === '1'
  const pedido = request.nextUrl.searchParams.get('duelo')

  try {
    const rows = await misDuelos(admin, me.id)
    let activo = rows.find((r) => r.status === 'active') ?? null
    // El que se está mirando, aunque ya haya terminado (para ver el final).
    if (!activo && pedido) {
      const { data } = await admin.from('cartas_duelos').select(COLS).eq('id', pedido).maybeSingle()
      const r = data as Row | null
      if (r && (r.player_a === me.id || r.player_b === me.id)) activo = r
    }
    const jugadas = activo ? await ponerAlDia(admin, activo) : []
    const entrante = rows.find((r) => r.status === 'pending' && r.player_b === me.id) ?? null
    const saliente = rows.find((r) => r.status === 'pending' && r.player_a === me.id) ?? null

    const lobby: LobbyDuelo = {
      ahora: Date.now(),
      bloqueo: null,
      maxStake: 0,
      rivales: null,
      entrante: entrante ? reto(entrante, true) : null,
      saliente: saliente ? reto(saliente, false) : null,
      duelo: activo ? vistaDuelo(activo, jugadas, me.id, Date.now()) : null,
    }

    if (conLista) {
      const [cerrada, mio] = await Promise.all([aulaAbierta(admin, me), mazoPublicado(admin, me.id)])
      lobby.bloqueo = cerrada ?? (mio.mazo ? null : 'Para entrar a un duelo, publicá tu mazo (paso 10).')
      if (!lobby.bloqueo && me.aulaId) {
        const [{ data }, max] = await Promise.all([
          admin.from('area_proyectos').select('user_id, publicado_snapshot').eq('aula_id', me.aulaId).eq('publicado', true).neq('user_id', me.id),
          maxStakeDe(admin, me),
        ])
        lobby.maxStake = max
        // Solo alias y título: nunca el nombre, ni el código, ni victorias.
        lobby.rivales = ((data ?? []) as { user_id: string; publicado_snapshot: FotoPublicada | null }[])
          .map((p) => ({ id: p.user_id, m: mazoDueloDesdeFoto(p.publicado_snapshot) }))
          .filter((x): x is { id: string; m: MazoDuelo } => !!x.m)
          .map<RivalLista>((x) => ({ id: x.id, alias: x.m.alias, titulo: x.m.titulo }))
          .sort((x, y) => x.alias.localeCompare(y.alias, 'es'))
      } else {
        lobby.rivales = []
      }
    }
    return NextResponse.json(lobby)
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Error', 500)
  }
}

// ─── POST ──────────────────────────────────────────────────────────────────
export async function POST(request: NextRequest) {
  const me = await getArenaCaller()
  if (!me) return err('No autenticado', 401)
  const body = await request.json().catch(() => ({}))
  const admin = adminClient()
  const accion = String(body.accion ?? '')
  const yo = { id: me.id, isAdmin: me.isAdmin, isTest: me.isTest }

  try {
    if (accion === 'retar') {
      const stake = Number(body.stake ?? 0) as Stake
      const rivalId = String(body.rival ?? '')
      if (rivalId === me.id) return err('No te podés retar a vos.')
      const cerrada = await aulaAbierta(admin, me)
      if (cerrada) return err(cerrada)
      const rp = await perfil(admin, rivalId)
      if (!rp || !me.aulaId || rp.aula_id !== me.aulaId) return err('Solo podés retar a alguien de tu aula.')
      const [mio, suyo] = await Promise.all([mazoPublicado(admin, me.id), mazoPublicado(admin, rivalId)])
      if (!mio.mazo) return err('Para entrar a un duelo, publicá tu mazo (paso 10).')
      if (!suyo.mazo) return err('Tu rival todavía no publicó un mazo que cumpla las reglas.')
      const ocupados = await admin.from('cartas_duelos').select(COLS).in('status', ['pending', 'active'])
        .or(`player_a.in.(${me.id},${rivalId}),player_b.in.(${me.id},${rivalId})`)
      const vivos = (ocupados.data ?? []) as Row[]
      await vencerRetos(admin, vivos)
      if (vivos.some((r) => r.status === 'active' && (r.player_a === me.id || r.player_b === me.id))) return err('Ya estás en un duelo.')
      if (vivos.some((r) => r.status === 'active')) return err('Tu rival está en otro duelo. Probá en un rato.')
      if (vivos.some((r) => r.status === 'pending' && r.player_a === me.id)) return err('Ya tenés un reto esperando respuesta.')
      const problema = await problemaStake(admin, yo, { id: rp.id, isAdmin: rp.role === 'admin', isTest: rp.is_test }, stake)
      if (problema) return err(problema)
      const { data, error } = await admin.from('cartas_duelos').insert({
        aula_id: me.aulaId, player_a: me.id, player_b: rivalId, stake, mazo_a: mio.mazo, mazo_b: suyo.mazo,
        seed: Math.floor(Math.random() * 2 ** 31),
      }).select('id').single()
      if (error) return err(error.message, 500)
      return NextResponse.json({ ok: true, id: (data as { id: string }).id })
    }

    const id = String(body.id ?? '')
    const { data: d } = await admin.from('cartas_duelos').select(COLS).eq('id', id).maybeSingle()
    const row = d as Row | null
    if (!row || (row.player_a !== me.id && row.player_b !== me.id)) return err('Ese duelo no existe.', 404)
    const lado: Lado = row.player_a === me.id ? 'a' : 'b'

    if (accion === 'aceptar') {
      if (row.status !== 'pending' || lado !== 'b') return err('Ese reto ya no está.')
      if (venceReto(row) < Date.now()) { await vencerRetos(admin, [row]); return err('El reto venció. Pedile que te rete de nuevo.') }
      const { count } = await admin.from('cartas_duelos').select('id', { count: 'exact', head: true }).eq('status', 'active')
        .or(`player_a.in.(${row.player_a},${row.player_b}),player_b.in.(${row.player_a},${row.player_b})`)
      if ((count ?? 0) > 0) return err('Uno de los dos ya está en otro duelo.')
      if (row.stake > 0) {
        const pa = await perfil(admin, row.player_a)
        const problema = await problemaStake(admin, { id: row.player_a, isAdmin: pa?.role === 'admin', isTest: !!pa?.is_test }, yo, row.stake as Stake)
        if (problema) return err(problema)
      }
      const { data: ok } = await admin.from('cartas_duelos').update({ status: 'active', started_at: new Date().toISOString() })
        .eq('id', id).eq('status', 'pending').select('id')
      if (!ok?.length) return err('Ese reto ya no está.')
      // Mi propio reto pendiente (si había) ya no hace falta.
      await admin.from('cartas_duelos').update({ status: 'cancelled', finished_at: new Date().toISOString() }).eq('player_a', me.id).eq('status', 'pending')
      return NextResponse.json({ ok: true, id })
    }

    if (accion === 'rechazar' || accion === 'cancelar') {
      if (row.status !== 'pending' || lado !== (accion === 'rechazar' ? 'b' : 'a')) return err('Ese reto ya no está.')
      await admin.from('cartas_duelos').update({ status: accion === 'rechazar' ? 'declined' : 'cancelled', finished_at: new Date().toISOString() })
        .eq('id', id).eq('status', 'pending')
      return NextResponse.json({ ok: true })
    }

    if (accion === 'rendirse') {
      if (row.status !== 'active') return err('El duelo ya terminó.')
      await admin.rpc('cartas_duelo_cerrar', { p_duelo: id, p_ganador: ganadorSiSeRinde(lado), p_motivo: 'abandono' })
      return NextResponse.json({ ok: true })
    }

    if (accion === 'jugar') {
      if (row.status !== 'active' || !row.mazo_a || !row.mazo_b || !row.started_at) return err('El duelo ya terminó.')
      const jugadas = await ponerAlDia(admin, row)
      if (row.status !== 'active') return err('El duelo ya terminó.')
      const av = avanzar(row.mazo_a.cartas, row.mazo_b.cartas, jugadas, Date.parse(row.started_at), Date.now())
      const carta = Number(body.carta)
      const problema = problemaJugada(av, lado, carta)
      if (problema) return err(problema)
      const { error } = await admin.from('cartas_duelo_jugadas').insert({ duelo_id: id, ronda: av.ronda, lado, carta_id: carta })
      if (error) return err('Ya elegiste tu carta de esta ronda.')
      await ponerAlDia(admin, row)
      return NextResponse.json({ ok: true })
    }

    return err('Acción desconocida.')
  } catch (e) {
    return err(e instanceof Error ? e.message : 'Error', 500)
  }
}
