import { LOGO_EDUCAR as L } from './logo-educar'

/** El logo de educ.ar lab Mendoza en píxeles. Los dos colores del original son
 *  dos tintas del tema, así que el mismo dibujo sirve en oscuro y en claro.
 *  data-px="svg": WallpaperFX lo desarma junto con el título. */
export default function LogoEducar({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${L.w} ${L.h}`} shapeRendering="crispEdges" role="img" aria-label="educ.ar lab Mendoza" data-px="svg">
      <path d={L.fuerte} style={{ fill: 'hsl(var(--tx))' }} />
      <path d={L.suave} style={{ fill: 'hsl(var(--tx2))' }} />
    </svg>
  )
}
