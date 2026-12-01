import { redirect } from 'next/navigation'
import Header from '@/components/layout/Header'
import ProgramShell from '@/components/ui/ProgramShell'
import Win from '@/components/ui/Win'
import RodolfoImg from '@/components/game/RodolfoImg'
import AvatarApp from '@/components/game/avatar/AvatarApp'
import { isLocalMode } from '@/lib/local-mode'
import { TODAS_LAS_HERRAMIENTAS } from '@/lib/game/avatar/avatar'
import { accesoAvatar, MENSAJE_AVATAR_CERRADO } from '@/lib/game/avatar/acceso'

export const metadata = { title: 'Mi Avatar · PySQLBossRush' }
export const dynamic = 'force-dynamic'

// Mi Avatar: el dibujo pixel que va al lado del nombre del alumno.

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen desk-theme">
      <Header />
      <main className="mx-auto px-4 py-6" style={{ maxWidth: 1200 }}>
        <ProgramShell>{children}</ProgramShell>
      </main>
    </div>
  )
}

export default async function AvatarPage() {
  if (isLocalMode()) return <Marco><AvatarApp herramientas={TODAS_LAS_HERRAMIENTAS} /></Marco>

  const { createClient } = await import('@/lib/supabase/server')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles').select('username, role, aula_id').eq('id', user.id).maybeSingle()
  const acceso = await accesoAvatar(supabase, { isAdmin: profile?.role === 'admin', aulaId: profile?.aula_id ?? null })

  if (!acceso.abierto) {
    return (
      <Marco>
        <div className="flex justify-center p-3 sm:p-10">
          <Win title="MI_AVATAR.EXE" active style={{ width: '100%', maxWidth: 520 }} bodyStyle={{ padding: '18px 20px' }}>
            <div className="flex items-start gap-4">
              <RodolfoImg width={72} height={72} alt="Rodolfo" style={{ imageRendering: 'pixelated', flexShrink: 0 }} />
              <div>
                <div style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: 30, lineHeight: 1 }}>CERRADO POR AHORA</div>
                <p style={{ fontFamily: 'var(--font-text), monospace', fontSize: 21, lineHeight: 1.2, color: 'hsl(var(--tx2))', margin: '10px 0 0' }}>{MENSAJE_AVATAR_CERRADO}</p>
              </div>
            </div>
          </Win>
        </div>
      </Marco>
    )
  }

  return (
    <Marco>
      <AvatarApp herramientas={[...acceso.herramientas]} nombre={(profile?.username as string | undefined) ?? undefined} />
    </Marco>
  )
}
