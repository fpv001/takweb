import { useState, type ReactNode } from 'react'
import { detectLang } from '@/lib/utils'
import { Alert, Avatar, Btn } from '@/components/UI'
import { Icon } from '@/components/Icon'
import { PlatillosCalificar, faltanEstrellasPlatillos, mensajeFaltanEstrellas, type PlatilloElegido } from '@/components/PlatillosCalificar'
import type { PlatilloPublico } from '@/lib/platillos'

// Demo de la liga de un colaborador en un restaurante, desde "Mi tak!": quien presenta la pulsera hace de mesero.
// Restaurante y platillos son ficticios (fotos de Unsplash en public/demo) y no se guarda nada.

const textos = {
  es: {
    demo: 'Demo',
    hello: 'Te atendió',
    puesto: 'Restaurante demo',
    intro: 'Así vive tak! un cliente de restaurante. Nada de esto se guarda.',
    service: (n: string) => `¿Cómo te atendió ${n}?`,
    star: (n: number) => `${n} de 5 estrellas`,
    placeholder: 'Cuéntanos de tu visita (opcional)...',
    dishesTitle: (n: string) => `¿Qué te llevó ${n}?`,
    dishesSub: 'Toca los platillos que probaste y califícalos',
    google: 'Con 4 o 5 estrellas, tak! invita a publicar la reseña en Google del restaurante.',
    toTip: 'Seguir a la propina',
    tipTitle: (n: string) => `¿Le dejas propina a ${n}?`,
    tipNote: 'En el demo no se cobra nada.',
    sendTip: (n: number) => `Simular propina de $${n}`,
    skip: 'Terminar sin propina',
    back: 'Volver',
    exit: 'Salir del demo',
    doneTitle: '¡Así de fácil!',
    doneSub: (n: string, d: number) => `${n} recibe tu reseña${d ? ` y el restaurante la calificación de ${d === 1 ? 'tu platillo' : `tus ${d} platillos`}` : ''}. El gerente lo ve todo en su panel.`,
    doneTip: (n: string, m: number) => `Y $${m} MXN de propina directo a ${n}.`,
    again: 'Repetir demo',
  },
  en: {
    demo: 'Demo',
    hello: 'You were served by',
    puesto: 'Demo restaurant',
    intro: 'This is how a restaurant guest experiences tak!. Nothing here is saved.',
    service: (n: string) => `How was ${n}’s service?`,
    star: (n: number) => `${n} out of 5 stars`,
    placeholder: 'Tell us about your visit (optional)...',
    dishesTitle: (n: string) => `What did ${n} bring you?`,
    dishesSub: 'Tap the dishes you tried and rate them',
    google: 'With 4 or 5 stars, tak! invites guests to post the review on the restaurant’s Google page.',
    toTip: 'Continue to tip',
    tipTitle: (n: string) => `Leave ${n} a tip?`,
    tipNote: 'Nothing is charged in the demo.',
    sendTip: (n: number) => `Simulate a $${n} tip`,
    skip: 'Finish without a tip',
    back: 'Back',
    exit: 'Exit demo',
    doneTitle: 'That easy!',
    doneSub: (n: string, d: number) => `${n} gets your review${d ? ` and the restaurant your rating of ${d === 1 ? 'your dish' : `${d} dishes`}` : ''}. The manager sees it all on their dashboard.`,
    doneTip: (n: string, m: number) => `Plus a $${m} MXN tip straight to ${n}.`,
    again: 'Try again',
  },
}

const foto = (f: string) => `${import.meta.env.BASE_URL}demo/${f}.jpg`
const PLATILLOS: Record<'es' | 'en', PlatilloPublico[]> = {
  es: [
    { id: 'tacos', nombre: 'Tacos de arrachera', descripcion: 'Tortilla hecha a mano', foto_path: foto('tacos') },
    { id: 'guacamole', nombre: 'Guacamole en molcajete', descripcion: 'Con totopos de la casa', foto_path: foto('guacamole') },
    { id: 'enchiladas', nombre: 'Enchiladas verdes', descripcion: 'Pollo, crema y cebolla morada', foto_path: foto('enchiladas') },
    { id: 'flan', nombre: 'Flan napolitano', descripcion: 'Receta de la casa', foto_path: foto('flan') },
  ],
  en: [
    { id: 'tacos', nombre: 'Skirt steak tacos', descripcion: 'Handmade tortillas', foto_path: foto('tacos') },
    { id: 'guacamole', nombre: 'Molcajete guacamole', descripcion: 'With house tortilla chips', foto_path: foto('guacamole') },
    { id: 'enchiladas', nombre: 'Green enchiladas', descripcion: 'Chicken, cream and red onion', foto_path: foto('enchiladas') },
    { id: 'flan', nombre: 'Flan napolitano', descripcion: 'House recipe', foto_path: foto('flan') },
  ],
}

const MONTOS = [50, 100, 200]

export function DemoRestaurante({ nombre, foto: fotoMesero, bar, footer, onExit }: { nombre: string; foto: string | null; bar: ReactNode; footer: ReactNode; onExit: () => void }) {
  const lang = detectLang()
  const t = textos[lang]
  const n = nombre.trim().split(/\s+/)[0].toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase())
  const [paso, setPaso] = useState<'servicio' | 'propina' | 'listo'>('servicio')
  const [estrellas, setEstrellas] = useState(0)
  const [texto, setTexto] = useState('')
  const [elegidos, setElegidos] = useState<PlatilloElegido[]>([])
  const [faltan, setFaltan] = useState(false)
  const [monto, setMonto] = useState(100)
  const [propina, setPropina] = useState(0)

  function aPropina() {
    if (faltanEstrellasPlatillos(elegidos)) { setFaltan(true); return }
    setPaso('propina')
  }

  function reiniciar() {
    setPaso('servicio'); setEstrellas(0); setTexto(''); setElegidos([]); setFaltan(false); setMonto(100); setPropina(0)
  }

  const header = (
    <header className="tk-ghead">
      <Avatar name={nombre} src={fotoMesero} size={96} />
      <div>
        <p className="tk-ghead__hello">{t.hello}</p>
        <h1 className="tk-ghead__name">{nombre}</h1>
        <p className="tk-ghead__meta"><span>{t.puesto}</span></p>
      </div>
    </header>
  )

  if (paso === 'listo') return (
    <div className="tk-guest">
      {bar}
      {header}
      <main className="tk-gcard">
        <div className="tk-success" role="status">
          <span className="tk-success__mark"><Icon name="check" /></span>
          <h2 className="tk-success__title">{t.doneTitle}</h2>
          <p className="tk-success__text">{t.doneSub(n, elegidos.length)}</p>
          {propina > 0 && <p className="tk-success__text">{t.doneTip(n, propina)}</p>}
          <div className="tk-gactions" style={{ width: '100%' }}>
            <Btn variant="secondary" icon="back" onClick={onExit} block>{t.exit}</Btn>
            <Btn variant="text" onClick={reiniciar} block>{t.again}</Btn>
          </div>
        </div>
        {footer}
      </main>
    </div>
  )

  return (
    <div className="tk-guest tk-guest--compact">
      {bar}
      {header}
      <main className="tk-gcard">
        <Btn variant="text" icon="back" onClick={paso === 'propina' ? () => setPaso('servicio') : onExit}>{paso === 'propina' ? t.back : t.exit}</Btn>
        <p className="tk-gnote"><strong>{t.demo}:</strong> {t.intro}</p>

        {paso === 'servicio' && (
          <div>
            <h2 className="tk-gtitle">{t.service(n)}</h2>
            <div className="tk-rate" role="group" aria-label={t.service(n)}>
              {[1, 2, 3, 4, 5].map(s => (
                <button key={s} type="button" onClick={() => setEstrellas(s)} className={s <= estrellas ? 'is-on' : undefined}
                  aria-label={t.star(s)} aria-pressed={s === estrellas}>
                  <Icon name="star" />
                </button>
              ))}
            </div>
            {estrellas >= 4 && <Alert tone="success">{t.google}</Alert>}
            <label className="tk-field">
              <span className="tk-sr">{t.service(n)}</span>
              <textarea className="tk-textarea" placeholder={t.placeholder} value={texto} maxLength={1000}
                onChange={e => setTexto(e.target.value)} rows={3} />
            </label>
            <PlatillosCalificar platillos={PLATILLOS[lang]} elegidos={elegidos} marcarFaltantes={faltan}
              titulo={t.dishesTitle(n)} subtitulo={t.dishesSub}
              onChange={v => { setFaltan(false); setElegidos(v) }} />
            {faltan && <Alert>{mensajeFaltanEstrellas()}</Alert>}
            {estrellas > 0 && (
              <div className="tk-gactions">
                <Btn icon="tip" onClick={aPropina} block>{t.toTip}</Btn>
              </div>
            )}
          </div>
        )}

        {paso === 'propina' && (
          <div>
            <h2 className="tk-gtitle">{t.tipTitle(n)}</h2>
            <div className="tk-amounts" role="group" aria-label={t.tipTitle(n)}>
              {MONTOS.map(a => (
                <button key={a} type="button" className="tk-amount" aria-pressed={monto === a} onClick={() => setMonto(a)}>
                  <span className="tk-amount__value">${a}</span>
                  <span className="tk-amount__cur">MXN</span>
                </button>
              ))}
            </div>
            <p className="tk-muted" style={{ textAlign: 'center', margin: '12px 0' }}>{t.tipNote}</p>
            <div className="tk-gactions">
              <Btn icon="tip" onClick={() => { setPropina(monto); setPaso('listo') }} block>{t.sendTip(monto)}</Btn>
              <Btn variant="secondary" onClick={() => { setPropina(0); setPaso('listo') }} block>{t.skip}</Btn>
            </div>
          </div>
        )}
        {footer}
      </main>
    </div>
  )
}
