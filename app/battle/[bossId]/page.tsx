import { notFound, redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { isLocalMode } from '@/lib/local-mode'
import LocalBattleView from '@/components/game/LocalBattleView'
import Header from '@/components/layout/Header'
import CombatArena from '@/components/game/CombatArena'
import { getBossById } from '@/lib/game/bosses'
import { getChallengesForBoss } from '@/lib/game/challenges'
import { getEnabledBossIds } from '@/lib/supabase/enabled-bosses'
import { getEnabledTiers } from '@/lib/supabase/enabled-tiers'
import { TIER_COOKIE, pickTier, tierForBoss } from '@/lib/game/tiers'
import TestHud from '@/components/game/TestHud'
import { isTestUser } from '@/lib/test-student/server'
import AdminViewBar from '@/components/game/AdminViewBar'
import { ADMIN_VIEW_COOKIE, parseAdminView } from '@/lib/admin/view-mode'
import ArquitectoCartas from '@/components/game/arquitecto/ArquitectoCartas'
import { ARQ, ARQUITECTO_ID } from '@/lib/game/cartas/arquitecto'
import type { FotoPublicada } from '@/lib/game/cartas/area-store'

interface PageProps {
  params: Promise<{ bossId: string }>
  /** `?practica=1`: revancha contra un jefe ya derrotado — no guarda nada ni da premios. */
  searchParams: Promise<{ practica?: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { bossId } = await params
  const boss = getBossById(bossId)
  return { title: boss ? `${boss.name} · Batalla` : 'Batalla' }
}

// ── Local mode: client component reads user + HP + tier from localStorage ──
function LocalBattlePage({ bossId, practice }: { bossId: string; practice: boolean }) {
  const boss = getBossById(bossId)
  if (!boss) notFound()

  return (
    <LocalBattleView
      boss={boss}
      victoryHref={boss.classNumber === 14 ? '/finale' : undefined}
      practiceRequested={practice}
    />
  )
}

// ── Supabase mode ─────────────────────────────────────────────────────────────
async function SupabaseBattlePage({ bossId, practiceRequested }: { bossId: string; practiceRequested: boolean }) {
  const { createClient } = await import('@/lib/supabase/server')

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const boss = getBossById(bossId)
  if (!boss) notFound()

  const { data: profile } = await supabase
    .from('profiles')
    .select('username, role, aula_id')
    .eq('id', user.id)
    .single()

  const isAdmin = profile?.role === 'admin'
  const enabledTiers = await getEnabledTiers(supabase, user.id, isAdmin)
  const cookieStore = await cookies()
  const preferido = pickTier(enabledTiers, cookieStore.get(TIER_COOKIE)?.value)
  const tier = preferido && tierForBoss(boss.type, preferido)
  const adminView = parseAdminView(cookieStore.get(ADMIN_VIEW_COOKIE)?.value)
  const adminTools = isAdmin && adminView === 'admin'
  if (!tier) redirect('/dashboard')

  if (!isAdmin) {
    const enabledIds = await getEnabledBossIds(supabase, user.id)
    if (!enabledIds.has(bossId)) redirect('/dashboard')
  }

  // Práctica: solo si de verdad ya lo derrotó. No se crea ni se toca ningún
  // battle_record (así no cambian diamantes, Mercader ni estadísticas del docente).
  let practice = false
  if (practiceRequested) {
    const { data: won } = await supabase
      .from('battle_records')
      .select('id')
      .eq('user_id', user.id)
      .eq('boss_id', bossId)
      .eq('is_completed', true)
      .limit(1)
    practice = (won ?? []).length > 0
  }

  // Reutiliza el registro existente (en curso o completado); solo crea uno si no hay ninguno.
  const { data: existing } = await supabase
    .from('battle_records')
    .select('*')
    .eq('user_id', user.id)
    .eq('boss_id', bossId)
    .order('is_completed', { ascending: true })
    .order('started_at', { ascending: false })
    .limit(1)

  let battle = existing?.[0] ?? null

  if (!battle && !practice) {
    const { data: newBattle } = await supabase
      .from('battle_records')
      .insert({
        user_id: user.id,
        boss_id: bossId,
        hp_current: boss.hpMax,
        is_completed: false,
        attacks_count: 0,
      })
      .select()
      .single()
    battle = newBattle
  }

  // Jefes ya derrotados (sin contar este): el Mercader aparece cada 2.
  const { data: doneRows } = await supabase
    .from('battle_records')
    .select('boss_id')
    .eq('user_id', user.id)
    .eq('is_completed', true)
    .neq('boss_id', bossId)
  const defeatedBefore = new Set((doneRows ?? []).map((r: { boss_id: string }) => r.boss_id)).size

  const isTest = await isTestUser(supabase, user.id)
  const challenges = getChallengesForBoss(bossId, tier)
  const username = profile?.username ?? user.email?.split('@')[0] ?? 'Jugador'

  // El Arquitecto con cartas (Junior): invocar el mazo + duelo. El docente lo
  // apaga por aula (aulas.arquitecto_cartas, migración 024; sin la columna, prendido).
  let arquitecto: { foto: FotoPublicada | null; golpe1Hecho: boolean } | null = null
  if (bossId === ARQUITECTO_ID && tier === 'junior') {
    let conCartas = true
    const aulaId = (profile as { aula_id?: string | null } | null)?.aula_id
    if (aulaId) {
      const { data: aula } = await supabase.from('aulas').select('*').eq('id', aulaId).maybeSingle()
      conCartas = (aula as { arquitecto_cartas?: boolean | null } | null)?.arquitecto_cartas !== false
    }
    if (conCartas) {
      const { data: area } = await supabase.from('area_proyectos').select('publicado, publicado_snapshot').eq('user_id', user.id).maybeSingle()
      const fila = area as { publicado?: boolean; publicado_snapshot?: FotoPublicada | null } | null
      let golpe1Hecho = false
      if (battle && !practice) {
        const { data: g1 } = await supabase.from('attack_records').select('id')
          .eq('battle_id', battle.id).eq('challenge_id', ARQ.idGolpe1).eq('is_correct', true).limit(1)
        golpe1Hecho = (g1 ?? []).length > 0
      }
      arquitecto = { foto: fila?.publicado && fila.publicado_snapshot ? fila.publicado_snapshot : null, golpe1Hecho }
    }
  }

  return (
    <div className="min-h-screen flex flex-col desk-theme">
      <Header username={username} role={profile?.role} />

      <main className="flex-1 mx-auto w-full px-4 py-5" style={{ maxWidth: 1180 }}>

        {arquitecto ? (
          <ArquitectoCartas
            boss={boss}
            initialHp={practice ? boss.hpMax : battle?.hp_current ?? boss.hpMax}
            initialDefeated={practice ? false : battle?.is_completed ?? false}
            foto={arquitecto.foto}
            golpe1Hecho={arquitecto.golpe1Hecho}
            persist={battle && !practice ? { battleId: battle.id, userId: user.id, attacksCount: battle.attacks_count } : undefined}
            victoryHref={!practice ? '/finale' : undefined}
            practice={practice}
            testMode={isTest || adminTools}
          />
        ) : (
        <CombatArena
          boss={boss}
          challenges={challenges}
          tier={tier}
          showGuide={tier !== 'senior'}
          initialHp={practice ? boss.hpMax : battle?.hp_current ?? boss.hpMax}
          initialDefeated={practice ? false : battle?.is_completed ?? false}
          victoryHref={!practice && boss.classNumber === 14 ? '/finale' : undefined}
          practice={practice}
          defeatedBefore={defeatedBefore}
          testMode={isTest || adminTools}
          adminTools={adminTools}
          persist={battle && !practice ? { battleId: battle.id, userId: user.id, attacksCount: battle.attacks_count } : undefined}
        />
        )}
      </main>
      {isTest && <TestHud />}
      {isAdmin && <AdminViewBar view={adminView} tier={tier} />}
    </div>
  )
}

export default async function BattlePage({ params, searchParams }: PageProps) {
  const { bossId } = await params
  const practice = (await searchParams).practica === '1'
  if (isLocalMode()) return <LocalBattlePage bossId={bossId} practice={practice} />
  return <SupabaseBattlePage bossId={bossId} practiceRequested={practice} />
}
