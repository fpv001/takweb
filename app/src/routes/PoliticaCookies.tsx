import { useEffect } from 'react'
import { detectLang } from '@/lib/utils'
import logoUrl from '@/assets/tak-logo.webp'

// Política de cookies y almacenamiento local de tak! (/cookies).
// Si agregas o quitas algo que se guarde en el navegador (localStorage, sessionStorage o cookies),
// actualiza la tabla de aquí y la fecha.

const ACTUALIZADA = { es: '16 de diciembre de 2026', en: 'December 16, 2026' }
const CONTACTO = 'hello@thanksarekind.com'

type Fila = { nombre: string; para: string; dura: string }

const textos = {
  es: {
    titulo: 'Política de cookies',
    actualizada: 'Última actualización',
    intro: 'En tak! no usamos cookies de publicidad, de analítica ni de rastreo, y no compartimos lo que se guarda en tu teléfono con nadie. Lo único que guardamos en tu navegador son datos pequeños para que la página funcione bien. Aquí te explicamos cuáles son, para qué sirven y cómo borrarlos.',
    queSon: '¿Qué son las cookies y el almacenamiento local?',
    queSonTxt: 'Son archivos o datos pequeños que una página guarda en tu navegador para recordar algo entre una visita y otra (por ejemplo, que ya dejaste una reseña). tak! usa sobre todo el almacenamiento local del navegador (localStorage y sessionStorage), que funciona igual que una cookie pero nunca se envía a nuestros servidores: se queda en tu teléfono.',
    tipo: 'Todo lo que usamos es estrictamente necesario o de funcionamiento: sin esto la página no podría recordar tus pasos ni evitar reseñas duplicadas. Por eso no te pedimos aceptarlo; solo te avisamos.',
    ligas: 'Al abrir una liga de tak! (pulsera, dock o tarjeta)',
    panel: 'En el panel (solo si tienes una cuenta)',
    sitio: 'En thanksarekind.com',
    cols: ['Nombre', 'Para qué sirve', 'Cuánto dura'],
    noHacemos: 'Lo que no hacemos',
    noHacemosLista: [
      'No usamos Google Analytics, Facebook Pixel ni herramientas parecidas.',
      'No te seguimos entre sitios ni armamos perfiles para publicidad.',
      'No vendemos ni compartimos lo que se guarda en tu teléfono.',
      'Para dejar una reseña no te pedimos nombre, correo ni teléfono.',
    ],
    terceros: 'Servicios de terceros',
    tercerosLista: [
      'Supabase: guarda las reseñas, calificaciones y fotos de los platillos. No pone cookies en las ligas públicas.',
      'Vercel: aloja la página. Como cualquier servidor, registra datos técnicos de la conexión (como la dirección IP) por seguridad y para que la página funcione.',
      'Google: solo si tocas "Publicar en Google". En ese momento sales de tak! y aplica la política de privacidad de Google.',
    ],
    borrar: 'Cómo borrarlos',
    borrarTxt: 'Puedes borrarlos cuando quieras desde la configuración de tu navegador (en Safari: Ajustes › Safari › Avanzado › Datos de sitios web; en Chrome: Configuración › Privacidad › Borrar datos de navegación). Si los borras, la página seguirá funcionando, pero no recordará tus pasos y te volverá a mostrar este aviso.',
    cambios: 'Cambios a esta política',
    cambiosTxt: 'Si cambiamos lo que guardamos en tu navegador, actualizaremos esta página y la fecha de arriba.',
    contacto: 'Contacto',
    contactoTxt: 'Si tienes dudas sobre esta política, escríbenos a',
    volver: 'Volver',
    filasLigas: [
      { nombre: 'tak_visited_…', para: 'Recordar que ya abriste esta liga para mostrarte directo las opciones.', dura: 'Hasta que borres los datos del navegador' },
      { nombre: 'tak_resena_…', para: 'Permitir una reseña por hora por colaborador o dock desde tu teléfono y evitar duplicados.', dura: '1 hora' },
      { nombre: 'tak_google_…', para: 'Recordar que ya publicaste en Google para no volver a pedírtelo.', dura: 'Hasta que borres los datos del navegador' },
      { nombre: 'tak_flow_…', para: 'Retomar tu reseña donde la dejaste al regresar de Google.', dura: '30 minutos; se borra al cerrar la pestaña' },
      { nombre: 'tak_k_…', para: 'Contar una sola visita por sesión al abrir una tarjeta tak!.', dura: 'Se borra al cerrar la pestaña' },
      { nombre: 'tak_cookies_ok', para: 'Recordar que ya viste el aviso de cookies.', dura: 'Hasta que borres los datos del navegador' },
    ] as Fila[],
    filasPanel: [
      { nombre: 'sb-…-auth-token', para: 'Mantener tu sesión iniciada de forma segura.', dura: 'Hasta que cierres sesión' },
      { nombre: 'tak_theme', para: 'Recordar si prefieres el modo claro u oscuro.', dura: 'Hasta que borres los datos del navegador' },
      { nombre: 'tak:…', para: 'Recordar la pestaña y la vista en la que estabas.', dura: 'Se borra al cerrar la pestaña o la sesión' },
    ] as Fila[],
    filasSitio: [
      { nombre: 'tak:lang', para: 'Recordar el idioma que elegiste (español o inglés).', dura: 'Hasta que borres los datos del navegador' },
    ] as Fila[],
  },
  en: {
    titulo: 'Cookie policy',
    actualizada: 'Last updated',
    intro: 'tak! does not use advertising, analytics or tracking cookies, and we never share what is stored on your phone. We only store small pieces of data in your browser so the page works properly. Here we explain what they are, what they are for and how to delete them.',
    queSon: 'What are cookies and local storage?',
    queSonTxt: 'They are small files or data a page stores in your browser to remember something between visits (for example, that you already left a review). tak! mostly uses the browser’s local storage (localStorage and sessionStorage), which works like a cookie but is never sent to our servers: it stays on your phone.',
    tipo: 'Everything we use is strictly necessary or functional: without it the page could not remember your steps or prevent duplicate reviews. That is why we do not ask you to accept it; we just let you know.',
    ligas: 'When you open a tak! link (wristband, dock or card)',
    panel: 'In the dashboard (only if you have an account)',
    sitio: 'On thanksarekind.com',
    cols: ['Name', 'Purpose', 'Duration'],
    noHacemos: 'What we don’t do',
    noHacemosLista: [
      'We don’t use Google Analytics, Facebook Pixel or similar tools.',
      'We don’t track you across sites or build advertising profiles.',
      'We don’t sell or share what is stored on your phone.',
      'To leave a review we don’t ask for your name, email or phone number.',
    ],
    terceros: 'Third-party services',
    tercerosLista: [
      'Supabase: stores reviews, ratings and dish photos. It sets no cookies on public links.',
      'Vercel: hosts the page. Like any server, it logs technical connection data (such as your IP address) for security and to make the page work.',
      'Google: only if you tap "Post on Google". At that point you leave tak! and Google’s privacy policy applies.',
    ],
    borrar: 'How to delete them',
    borrarTxt: 'You can delete them anytime from your browser settings (Safari: Settings › Safari › Advanced › Website Data; Chrome: Settings › Privacy › Clear browsing data). If you delete them, the page will still work, but it won’t remember your steps and will show you this notice again.',
    cambios: 'Changes to this policy',
    cambiosTxt: 'If we change what we store in your browser, we will update this page and the date above.',
    contacto: 'Contact',
    contactoTxt: 'If you have questions about this policy, write to us at',
    volver: 'Back',
    filasLigas: [
      { nombre: 'tak_visited_…', para: 'Remember you already opened this link to show you the options right away.', dura: 'Until you clear browser data' },
      { nombre: 'tak_resena_…', para: 'Allow one review per hour per team member or dock from your phone and prevent duplicates.', dura: '1 hour' },
      { nombre: 'tak_google_…', para: 'Remember you already posted on Google so we don’t ask again.', dura: 'Until you clear browser data' },
      { nombre: 'tak_flow_…', para: 'Resume your review where you left it when you come back from Google.', dura: '30 minutes; deleted when you close the tab' },
      { nombre: 'tak_k_…', para: 'Count a single visit per session when you open a tak! card.', dura: 'Deleted when you close the tab' },
      { nombre: 'tak_cookies_ok', para: 'Remember you already saw the cookie notice.', dura: 'Until you clear browser data' },
    ] as Fila[],
    filasPanel: [
      { nombre: 'sb-…-auth-token', para: 'Keep you securely signed in.', dura: 'Until you sign out' },
      { nombre: 'tak_theme', para: 'Remember whether you prefer light or dark mode.', dura: 'Until you clear browser data' },
      { nombre: 'tak:…', para: 'Remember the tab and view you were on.', dura: 'Deleted when you close the tab or sign out' },
    ] as Fila[],
    filasSitio: [
      { nombre: 'tak:lang', para: 'Remember the language you chose (Spanish or English).', dura: 'Until you clear browser data' },
    ] as Fila[],
  },
}

function Tabla({ filas, cols }: { filas: Fila[]; cols: string[] }) {
  return (
    <div className="tk-legal__table">
      <table>
        <thead><tr>{cols.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>
          {filas.map(f => (
            <tr key={f.nombre}>
              <td><code>{f.nombre}</code></td>
              <td>{f.para}</td>
              <td>{f.dura}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function PoliticaCookies() {
  const lang = detectLang()
  const t = textos[lang]

  useEffect(() => { document.title = `${t.titulo} · tak!` }, [t.titulo])

  return (
    <div className="tk-legal">
      <header className="tk-legal__bar">
        <a href="https://thanksarekind.com" aria-label="tak!"><img src={logoUrl} alt="tak!" /></a>
      </header>
      <main className="tk-legal__main">
        <h1>{t.titulo}</h1>
        <p className="tk-legal__date">{t.actualizada}: {ACTUALIZADA[lang]}</p>
        <p>{t.intro}</p>

        <h2>{t.queSon}</h2>
        <p>{t.queSonTxt}</p>
        <p>{t.tipo}</p>

        <h2>{t.ligas}</h2>
        <Tabla filas={t.filasLigas} cols={t.cols} />

        <h2>{t.panel}</h2>
        <Tabla filas={t.filasPanel} cols={t.cols} />

        <h2>{t.sitio}</h2>
        <Tabla filas={t.filasSitio} cols={t.cols} />

        <h2>{t.noHacemos}</h2>
        <ul>{t.noHacemosLista.map(x => <li key={x}>{x}</li>)}</ul>

        <h2>{t.terceros}</h2>
        <ul>{t.tercerosLista.map(x => <li key={x}>{x}</li>)}</ul>

        <h2>{t.borrar}</h2>
        <p>{t.borrarTxt}</p>

        <h2>{t.cambios}</h2>
        <p>{t.cambiosTxt}</p>

        <h2>{t.contacto}</h2>
        <p>{t.contactoTxt} <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a>.</p>

        {window.history.length > 1 && (
          <p><button type="button" className="tk-legal__back" onClick={() => window.history.back()}>← {t.volver}</button></p>
        )}
      </main>
      <p className="tk-gfoot">thanks are kind! <strong>tak!</strong></p>
    </div>
  )
}
