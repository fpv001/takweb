import { useEffect, useState } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { detectLang } from '@/lib/utils'
import { Avatar, Btn, Skeleton } from '@/components/UI'
import { DemoRestaurante } from '@/components/DemoRestaurante'
import { Icon, type IconName } from '@/components/Icon'
import logoUrl from '@/assets/tak-logo.webp'

// Pulsera tak! de un admin (/k/<codigo>): linktree "Conoce tak!".
//   Conoce tak!          -> landing (tak_config.conoce_url)
//   Pruébalo en un restaurante -> demo de la liga de un colaborador (servicio, platillos y propina), no guarda nada
//   Ver video            -> el video de tak! (pulsera y dock, vertical) se reproduce aquí mismo (app/public/videos)
// Cada toque se registra por pulsera (registrar_tak_evento) para medir a cada admin.

const translations = {
  es: {
    presents: 'Te lo presenta',
    tag: 'Agradecimientos que cuentan',
    title: 'Conoce tak!',
    conoce: 'Conoce tak!',
    conoceDesc: 'Reseñas y propinas digitales para tu negocio',
    resena: 'Pruébalo en un restaurante',
    resenaDesc: 'Demo: califica servicio, platillos y deja propina',
    video: 'Ver video',
    videoDesc: 'Dock y pulsera tak!',
    videoTitle: 'Así funciona tak!',
    soon: 'Próximamente',
    back: 'Volver',
    notAvailable: 'Esta pulsera no está disponible',
    notAvailableSub: 'Pero puedes conocer tak! aquí abajo.',
    footer: 'Hecho con',
  },
  en: {
    presents: 'Presented by',
    tag: 'Thanks that count',
    title: 'Meet tak!',
    conoce: 'Meet tak!',
    conoceDesc: 'Digital reviews and tips for your business',
    resena: 'Try it at a restaurant',
    resenaDesc: 'Demo: rate service and dishes, leave a tip',
    video: 'Watch the video',
    videoDesc: 'tak! dock and wristband',
    videoTitle: 'How tak! works',
    soon: 'Coming soon',
    back: 'Back',
    notAvailable: 'This wristband is not available',
    notAvailableSub: 'But you can still meet tak! below.',
    footer: 'Made with',
  },
}

type Tarjeta = { nombre: string; foto_url: string | null; google_place_id: string | null; video_url: string | null; conoce_url: string }
type Evento = 'abrir' | 'conoce' | 'resena' | 'video' | 'google'

const videoSrc = (ext: 'mp4' | 'jpg') => `${import.meta.env.BASE_URL}videos/tak.${ext}`

// Solo se aceptan ligas http(s) o rutas del mismo sitio (nada de javascript:)
function urlSegura(url: string | null | undefined, fallback: string | null = null) {
  if (!url) return fallback
  if (url.startsWith('/') && !url.startsWith('//')) return url
  try { const u = new URL(url); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : fallback } catch { return fallback }
}

export function TakCardPage({ codigo }: { codigo: string }) {
  const lang = detectLang()
  const t = translations[lang]

  const [tarjeta, setTarjeta] = useState<Tarjeta | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [vista, setVista] = useState<'menu' | 'demo' | 'video'>('menu')

  useEffect(() => { cargar() }, [codigo])

  function registrar(tipo: Evento) {
    return supabase.rpc('registrar_tak_evento', { p_codigo: codigo, p_tipo: tipo })
      .then(({ error: e }) => { if (e) console.error('Error registrando evento tak!:', e) })
  }

  async function cargar() {
    const { data, error: e } = await supabase.rpc('get_tak_tarjeta_publica', { p_codigo: codigo }).maybeSingle()
    if (e) console.error('Error cargando pulsera tak!:', e)
    if (e || !data) { setNotFound(true); document.title = 'tak!'; return }
    setTarjeta(data as Tarjeta)
    document.title = `${t.title} · tak!`
    // Un toque por sesión del navegador: recargar la página no infla el número
    try {
      const k = `tak_k_${codigo}`
      if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); registrar('abrir') }
    } catch { registrar('abrir') }
  }

  const conoceUrl = urlSegura(tarjeta?.conoce_url, '/') ?? '/'

  // Misma pestaña: espera al registro un instante (máx. 600 ms) para que no se pierda al navegar
  async function irAConoce() {
    await Promise.race([registrar('conoce'), new Promise(r => setTimeout(r, 600))])
    window.location.href = conoceUrl
  }

  function abrirVideo() {
    setVista('video')
    registrar('video')
  }

  // El evento 'resena' ahora cuenta las aperturas del demo
  function abrirDemo() {
    setVista('demo')
    registrar('resena')
  }

  const footer = <p className="tk-gfoot">{t.footer} <strong>tak!</strong></p>
  const bar = <div className="tk-gbar"><img src={logoUrl} alt="tak!" /><span className="tk-gbar__tag">{t.tag}</span></div>

  const option = (onClick: (() => void) | undefined, icon: IconName, title: string, desc: string, featured = false, disabled = false) => (
    <button type="button" onClick={onClick} className="tk-option" data-featured={featured || undefined}
      disabled={disabled} aria-disabled={disabled || undefined}>
      <span className="tk-option__icon"><Icon name={icon} /></span>
      <span>
        <span className="tk-option__title">{title}</span>
        <span className="tk-option__desc">{desc}</span>
      </span>
      {disabled ? <span className="tk-soon">{t.soon}</span> : <Icon name="chevronRight" className="tk-chevron" />}
    </button>
  )

  if (notFound) return (
    <div className="tk-guest">
      {bar}
      <header className="tk-ghead"><h1 className="tk-ghead__name">{t.title}</h1></header>
      <main className="tk-gcard">
        <div className="tk-success" style={{ flex: 'none', paddingBottom: 'var(--s-6)' }}>
          <h2 className="tk-gtitle" style={{ marginBottom: 4 }}>{t.notAvailable}</h2>
          <p className="tk-muted">{t.notAvailableSub}</p>
        </div>
        <div className="tk-options">
          {option(() => { window.location.href = '/' }, 'heart', t.conoce, t.conoceDesc, true)}
        </div>
        {footer}
      </main>
    </div>
  )

  if (!tarjeta) return (
    <div className="tk-guest" aria-busy="true">
      {bar}
      <header className="tk-ghead" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <Skeleton h={96} w={96} r={48} /><Skeleton h={28} w={180} />
      </header>
      <main className="tk-gcard" style={{ gap: 12 }}>
        <Skeleton h={72} r={18} /><Skeleton h={72} r={18} /><Skeleton h={72} r={18} />
      </main>
    </div>
  )

  const header = (
    <header className="tk-ghead">
      <Avatar name={tarjeta.nombre} src={tarjeta.foto_url} size={96} />
      <p className="tk-ghead__hello">{t.presents}</p>
      <h1 className="tk-ghead__name">{tarjeta.nombre}</h1>
    </header>
  )

  if (vista === 'demo') return <DemoRestaurante nombre={tarjeta.nombre} foto={tarjeta.foto_url} bar={bar} footer={footer} onExit={() => setVista('menu')} />

  if (vista === 'video') return (
    <div className="tk-guest tk-guest--compact">
      {bar}
      {header}
      <main className="tk-gcard">
        <Btn variant="text" icon="back" onClick={() => setVista('menu')}>{t.back}</Btn>
        <h2 className="tk-gtitle">{t.videoTitle}</h2>
        <video className="tk-video" src={videoSrc('mp4')} poster={videoSrc('jpg')} controls autoPlay playsInline preload="metadata" />
        {footer}
      </main>
    </div>
  )

  return (
    <div className="tk-guest">
      {bar}
      {header}
      <main className="tk-gcard">
        <div className="tk-options">
          {option(irAConoce, 'heart', t.conoce, t.conoceDesc, true)}
          {option(abrirDemo, 'star', t.resena, t.resenaDesc)}
          {option(abrirVideo, 'play', t.video, t.videoDesc)}
        </div>
        {footer}
      </main>
    </div>
  )
}
