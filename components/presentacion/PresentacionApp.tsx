'use client'

import { useRef } from 'react'
import Link from 'next/link'
import Win from '@/components/ui/Win'
import { useNarrowDesk } from '@/components/ui/desk/useDesktopWindows'
import { PixelBitmap, CHEST_CLOSED } from '@/components/game/architect/desktop/PixelBitmap'
import { WallpaperTitle } from '@/components/landing/Wallpaper'
import WallpaperFX from '@/components/landing/WallpaperFX'

// La página del QR, con el escritorio de la landing: barra de menú, título de
// fondo y una sola ventana con el aviso. Se ve en el celular y en el proyector.
export default function PresentacionApp() {
  const narrow = useNarrowDesk()
  const areaRef = useRef<HTMLElement>(null)

  return (
    <div
      className="landing-os flex flex-col"
      style={{
        minHeight: '100dvh', color: 'hsl(var(--tx))', background: 'hsl(var(--bg))',
        backgroundImage: 'radial-gradient(hsl(var(--tx) / 0.15) 1px, transparent 1px)', backgroundSize: '14px 14px',
      }}
    >
      <header
        className="flex items-center gap-2"
        style={{ height: narrow ? 40 : 34, flexShrink: 0, padding: '0 14px', background: 'hsl(var(--surface))', borderBottom: '2px solid hsl(var(--tx))' }}
      >
        <PixelBitmap rows={CHEST_CLOSED} scale={narrow ? 2 : 1.5} ink="currentColor" />
        <span style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: narrow ? 20 : 18, letterSpacing: '0.08em', lineHeight: 1 }}>PYCRAFT OS</span>
      </header>

      <main ref={areaRef} className="relative flex flex-1 flex-col items-center justify-center text-center" style={{ padding: '32px 16px', gap: 'clamp(28px, 5vh, 56px)' }}>
        <WallpaperFX areaRef={areaRef} titleSelector=".wallpaper-title" />
        <WallpaperTitle narrow={narrow} />
        <div className="relative w-full" style={{ maxWidth: 620 }}>
          <Win active title="PRESENTACION.EXE" bodyStyle={{ padding: narrow ? '24px 18px' : '32px 28px' }}>
            <h2 style={{ fontFamily: 'var(--font-jersey), monospace', fontSize: 'clamp(2rem, 5vw, 2.9rem)', fontWeight: 400, lineHeight: 1, margin: 0, textWrap: 'balance' }}>
              Presentación en desarrollo
            </h2>
            <p style={{ fontFamily: 'var(--font-text), monospace', fontSize: narrow ? 21 : 25, lineHeight: 1.2, color: 'hsl(var(--tx2))', margin: '14px 0 24px', textWrap: 'balance' }}>
              Estamos preparando esta página. Guardá el QR y volvé a escanearlo más adelante.
            </p>
            <Link href="/" className="cta-btn cta-btn--primary">Conocer el taller</Link>
          </Win>
        </div>
      </main>
    </div>
  )
}
