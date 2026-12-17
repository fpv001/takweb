import logoUrl from '@/assets/tak-logo.webp'

// Barra superior de las ligas públicas. Con la marca del negocio prendida, su logo va al frente y tak! queda como "by".
export function GuestBar({ logo, nombre, tag }: { logo?: string | null; nombre?: string | null; tag?: string }) {
  if (logo) return (
    <div className="tk-gbar tk-gbar--marca">
      <span className="tk-gbar__marca"><img src={logo} alt={nombre ?? ''} /></span>
      <span className="tk-gbar__by">by <img src={logoUrl} alt="tak!" /></span>
    </div>
  )
  return <div className="tk-gbar"><img src={logoUrl} alt="tak!" />{tag && <span className="tk-gbar__tag">{tag}</span>}</div>
}
