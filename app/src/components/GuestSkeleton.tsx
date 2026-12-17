import { Skeleton } from '@/components/UI'

// Carga de las ligas públicas: neutra (sin coral ni logo de tak!) porque aún no se sabe si el negocio usa su marca.
export function GuestSkeleton({ avatar = true }: { avatar?: boolean }) {
  return (
    <div className="tk-guest tk-guest--cargando" aria-busy="true">
      <div className="tk-gbar tk-gbar--marca">
        <Skeleton h={96} w={240} r={24} />
        <Skeleton h={12} w={64} />
      </div>
      <header className="tk-ghead" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        {avatar && <Skeleton h={88} w={88} r={999} />}
        <Skeleton h={12} w={110} />
        <Skeleton h={28} w={190} />
      </header>
      <main className="tk-gcard" style={{ gap: 12 }}>
        <Skeleton h={72} r={20} /><Skeleton h={72} r={20} /><Skeleton h={72} r={20} />
      </main>
    </div>
  )
}
