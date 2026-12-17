import { useEffect } from 'react'
import logoUrl from '@/assets/tak-logo.webp'
import { TakLogo } from '@/components/TakLogo'
import { colorClaro } from '@/lib/negocio'

type Props = { logo?: string | null; nombre?: string | null; tag?: string; fondo?: string | null; acento?: string | null }

// Barra superior de las ligas públicas. Con la marca del negocio prendida, su logo va al frente y tak! queda como "by".
// Los colores del negocio se publican en <body> (--guest-bg, --guest-acento) y los estilos de .tk-guest los toman.
export function GuestBar({ logo, nombre, tag, fondo, acento }: Props) {
  const claro = !!fondo && colorClaro(fondo)

  useEffect(() => {
    const b = document.body
    if (fondo) b.style.setProperty('--guest-bg', fondo)
    if (acento) { b.style.setProperty('--guest-acento', acento); b.dataset.guestAcento = '' }
    if (claro) b.dataset.guestTono = 'claro'
    return () => {
      b.style.removeProperty('--guest-bg'); b.style.removeProperty('--guest-acento')
      delete b.dataset.guestAcento; delete b.dataset.guestTono
    }
  }, [fondo, acento, claro])

  const tak = claro ? <TakLogo className="tk-gbar__tak" /> : <img src={logoUrl} alt="tak!" />
  if (logo) return (
    <div className="tk-gbar tk-gbar--marca">
      <span className="tk-gbar__marca"><img src={logo} alt={nombre ?? ''} /></span>
      <span className="tk-gbar__by">by {tak}</span>
    </div>
  )
  return <div className="tk-gbar">{tak}{tag && <span className="tk-gbar__tag">{tag}</span>}</div>
}
