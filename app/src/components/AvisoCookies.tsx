import { useState } from 'react'
import { detectLang } from '@/lib/utils'

// Aviso de cookies en las ligas públicas (pulsera, dock y tarjeta tak!).
// Solo informa: todo lo que se guarda es necesario para que la página funcione (ver /cookies),
// así que no hay "rechazar". Se muestra una vez por teléfono.

const CLAVE = 'tak_cookies_ok'

const textos = {
  es: { txt: 'Guardamos datos pequeños en tu teléfono solo para que esta página funcione. Sin publicidad ni rastreo.', ver: 'Ver política', ok: 'Entendido' },
  en: { txt: 'We store small bits of data on your phone only so this page works. No ads, no tracking.', ver: 'See policy', ok: 'Got it' },
}

function yaVisto() {
  try { return !!localStorage.getItem(CLAVE) } catch { return false }
}

export function AvisoCookies() {
  const [visible, setVisible] = useState(() => !yaVisto())
  const t = textos[detectLang()]
  if (!visible) return null

  function cerrar() {
    try { localStorage.setItem(CLAVE, Date.now().toString()) } catch { /* modo privado */ }
    setVisible(false)
  }

  return (
    <div className="tk-cookies" role="region" aria-label="Cookies">
      <p className="tk-cookies__txt">
        {t.txt}{' '}
        {/* Pestaña nueva: no se pierde la reseña que está escribiendo */}
        <a href="/cookies" target="_blank" rel="noopener">{t.ver}</a>
      </p>
      <button type="button" className="tk-cookies__ok" onClick={cerrar}>{t.ok}</button>
    </div>
  )
}
