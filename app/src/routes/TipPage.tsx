import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { getInitials, formatMXN, detectLang } from '@/lib/utils'
import { googleReviewUrl } from '@/lib/googlePlace'
import { Alert, Avatar, Btn, Skeleton } from '@/components/UI'
import { Icon, type IconName } from '@/components/Icon'
import logoUrl from '@/assets/tak-logo.webp'
import { enviarCalificacionesPlatillos, fetchPlatillosPublicos, type PlatilloPublico } from '@/lib/platillos'
import { PlatillosCalificar, faltanEstrellasPlatillos, mensajeFaltanEstrellas, type PlatilloElegido } from '@/components/PlatillosCalificar'
import { claveResenaColaborador, marcarResena, mensajeEspera, minutosParaResenar } from '@/lib/limite'
import { fetchModulosPublicos, MODULOS_PUBLICOS_SEGUROS, type ModulosPublicos } from '@/lib/negocio'

const SUGGESTED_AMOUNTS = [50, 100, 200]
type Step = 'landing' | 'review' | 'tip' | 'comment' | 'success'

const translations = {
  es: {
    labelAmount: '¿Cuánto deseas dejar?',
    labelOr: 'o paga con',
    labelReview: '¿Cómo fue tu experiencia?',
    reviewPlaceholder: 'Cuéntanos algo sobre tu experiencia...',
    customPlaceholder: 'Otro monto',
    payBtn: (amt: number) => `Pagar ${formatMXN(amt)}`,
    payBtnSelect: 'Selecciona un monto',
    successTitle: '¡Gracias!',
    successTip: (name: string) => `Tu propina llegó a ${name}. ¡Que tengas un excelente día!`,
    successReview: '¡Gracias por tu reseña!',
    successComment: (name: string) => `Tu mensaje fue enviado a ${name}`,
    errorTitle: 'Colaborador no encontrado',
    errorSub: 'Verifica el enlace e intenta de nuevo.',
    footer: 'Propinas digitales por',
    paymentDetails: 'Datos de pago',
    cardName: 'Nombre en la tarjeta',
    cardNumber: 'Número de tarjeta',
    reviewTip: 'Reseña + propina',
    reviewTipDesc: 'Califica su servicio y agradécele',
    tipOnly: 'Solo propina',
    tipOnlyDesc: 'Rápido y directo',
    commentOnly: 'Dejar un mensaje',
    commentOnlyDesc: 'Sin pago, solo unas palabras',
    alreadyReviewed: 'Ya dejaste una reseña anteriormente. ¿Quieres dejar otra propina?',
    reviewTitle: '¿Cómo fue tu experiencia?',
    googlePublish: '¡Tu reseña será publicada en Google!',
    googleButton: 'Publicar en Google',
    helpImprove: 'Tu comentario nos ayuda a mejorar',
    tipButton: 'Continuar a la propina',
    skipTipButton: 'Enviar sin propina',
    sendReview: 'Enviar reseña',
    googleCopied: 'Comentario copiado: pégalo en Google',
    googleThenTip: 'Tu comentario está copiado: pégalo en Google y publícalo. Al terminar, regresa aquí para dejar tu propina.',
    back: 'Volver',
    commentTitle: (name: string) => `Déjale un mensaje a ${name}`,
    commentPlaceholder: 'Cuéntale algo que te haya gustado o sugerencias de mejora...',
    thankYou: '¡Gracias!',
    commentReceived: 'Tu mensaje fue entregado. Nos ayuda a mejorar.',
    processing: 'Procesando...',
    quickRating: 'Califica tu experiencia (opcional)',
    continueBtn: 'Enviar mensaje',
    cardExpiry: 'Vencimiento',
    cardCvc: 'CVC',
    starLabel: (n: number) => `${n} de 5 estrellas`,
    hello: '¿Cómo te atendió?',
    tag: 'Agradecimientos que cuentan',
    otherPerson: 'Elegir a otra persona',
    thankAnother: 'Agradecer a alguien más',
    ratePlace: 'Calificar el lugar',
    dishesTitle: (n: string) => `¿Qué te trajo ${n}?`,
    dishesSub: 'Toca los platillos que probaste y califícalos',
    dishesThanks: (n: number) => n === 1 ? 'También guardamos la calificación de tu platillo.' : `También guardamos la calificación de tus ${n} platillos.`,
  },
  en: {
    labelAmount: 'How much would you like to leave?',
    labelOr: 'or pay with',
    labelReview: 'How was your experience?',
    reviewPlaceholder: 'Tell us about your experience...',
    customPlaceholder: 'Custom amount',
    payBtn: (amt: number) => `Pay ${formatMXN(amt)}`,
    payBtnSelect: 'Select an amount',
    successTitle: 'Thank you!',
    successTip: (name: string) => `Your tip was sent to ${name}. Have a wonderful day!`,
    successReview: 'Thank you for your review!',
    successComment: (name: string) => `Your message was sent to ${name}`,
    errorTitle: 'Staff member not found',
    errorSub: 'Please check the link and try again.',
    footer: 'Digital tips by',
    paymentDetails: 'Payment details',
    cardName: 'Cardholder name',
    cardNumber: 'Card number',
    reviewTip: 'Review + tip',
    reviewTipDesc: 'Rate their service and say thanks',
    tipOnly: 'Tip only',
    tipOnlyDesc: 'Quick and simple',
    commentOnly: 'Leave a message',
    commentOnlyDesc: 'No payment, just a few words',
    alreadyReviewed: 'You already left a review. Want to tip again?',
    reviewTitle: 'How was your experience?',
    googlePublish: 'Your review will be shared on Google!',
    googleButton: 'Post on Google',
    helpImprove: 'Your feedback helps us improve',
    tipButton: 'Continue to tip',
    skipTipButton: 'Send without a tip',
    sendReview: 'Send review',
    googleCopied: 'Comment copied: paste it in Google',
    googleThenTip: 'Your comment is copied: paste it on Google and post it. When you are done, come back here to leave your tip.',
    back: 'Back',
    commentTitle: (name: string) => `Leave a message for ${name}`,
    commentPlaceholder: 'Tell them something you liked or suggestions for improvement...',
    thankYou: 'Thank you!',
    commentReceived: 'Your message was delivered. It helps us improve.',
    processing: 'Processing...',
    quickRating: 'Rate your experience (optional)',
    continueBtn: 'Send message',
    cardExpiry: 'Expiry',
    cardCvc: 'CVC',
    starLabel: (n: number) => `${n} out of 5 stars`,
    hello: 'How was your service?',
    tag: 'Thanks that count',
    otherPerson: 'Choose someone else',
    thankAnother: 'Thank someone else',
    ratePlace: 'Rate the place',
    dishesTitle: (n: string) => `What did ${n} bring you?`,
    dishesSub: 'Tap the dishes you tried and rate them',
    dishesThanks: (n: number) => n === 1 ? 'We also saved your dish rating.' : `We also saved the ratings for your ${n} dishes.`,
  },
}

type Hotel = { id: string; nombre: string; tipo: string | null; google_place_id: string | null }
type Colaborador = {
  id: string; nombre: string; puesto: string | null
  foto_url: string | null; hotel_id: string
}

type Props = { linkId: string }

// Copia sin await: iOS Safari bloquea window.open si hay un await antes en el mismo gesto
function copyToClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => execCopy(text))
  } else {
    execCopy(text)
  }
}

function execCopy(text: string) {
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  try { document.execCommand('copy') } catch (err) { console.error('No se pudo copiar el comentario:', err) }
  document.body.removeChild(area)
}

// Si el navegador recarga la pestaña mientras el huésped está en Google, se retoma en la propina
const FLOW_TTL_MS = 30 * 60 * 1000
type Flow = { reviewId: string | null; estrellas: number; texto: string; at: number }

function leerFlow(linkId: string): Flow | null {
  try {
    const raw = sessionStorage.getItem(`tak_flow_${linkId}`)
    const f = raw ? (JSON.parse(raw) as Flow) : null
    return f && Date.now() - f.at < FLOW_TTL_MS ? f : null
  } catch { return null }
}

function guardarFlow(linkId: string, f: Omit<Flow, 'at'>) {
  try { sessionStorage.setItem(`tak_flow_${linkId}`, JSON.stringify({ ...f, at: Date.now() })) } catch { /* sin almacenamiento */ }
}

function borrarFlow(linkId: string) {
  try { sessionStorage.removeItem(`tak_flow_${linkId}`) } catch { /* sin almacenamiento */ }
}

export function TipPage({ linkId }: Props) {
  const lang = detectLang()
  const t = translations[lang]

  const [colaborador, setColaborador] = useState<Colaborador | null>(null)
  const [hotel, setHotel] = useState<Hotel | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [step, setStep] = useState<Step>('review')
  // Lo que tak! tiene activo para este negocio; sin propinas, la liga solo pide reseña
  const [mods, setMods] = useState<ModulosPublicos>(MODULOS_PUBLICOS_SEGUROS)
  const PROPINAS = mods.propinas
  const [hasVisited, setHasVisited] = useState(false)

  const [selectedAmount, setSelectedAmount] = useState(0)
  const [customAmount, setCustomAmount] = useState('')
  const [starRating, setStarRating] = useState(0)
  const [reviewText, setReviewText] = useState('')
  const [loading, setLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [cardName, setCardName] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [cardExpiry, setCardExpiry] = useState('')
  const [cardCvc, setCardCvc] = useState('')
  const [commentText, setCommentText] = useState('')
  const [pendingReviewId, setPendingReviewId] = useState<string | null>(null)
  const [cameFromReview, setCameFromReview] = useState(false)
  const [successType, setSuccessType] = useState<'tip' | 'comment' | 'review'>('tip')
  const [googleOpened, setGoogleOpened] = useState(false)
  const [copiedNotice, setCopiedNotice] = useState(false)
  // Llegó desde un dock (/r/<liga> -> /tip/<liga>?d=<dock>): las reseñas quedan ligadas a ese dock
  const [dockLink] = useState(() => new URLSearchParams(window.location.search).get('d'))
  const [puntoId, setPuntoId] = useState<string | null>(null)
  const [dockConLugar, setDockConLugar] = useState(false)
  // Menú del dock: lo que le trajo esta persona se califica dentro de la misma reseña
  const [platillos, setPlatillos] = useState<PlatilloPublico[]>([])
  const [elegidos, setElegidos] = useState<PlatilloElegido[]>([])
  const [errorPlatillos, setErrorPlatillos] = useState('')
  const [platillosGuardados, setPlatillosGuardados] = useState(0)
  // Si Supabase rechaza el guardado se avisa aquí con el motivo, en vez de dar las gracias en falso
  const [errorGuardar, setErrorGuardar] = useState('')
  const platillosEnviadosRef = useRef(false)
  // Guarda la reseña en cuanto se toca Google; los pasos siguientes esperan esta promesa y la actualizan
  const pendingSaveRef = useRef<Promise<string | null> | null>(null)

  useEffect(() => { loadColaborador() }, [linkId])

  useEffect(() => {
    const visited = localStorage.getItem(`tak_visited_${linkId}`)
    setHasVisited(!!visited)
    const flow = leerFlow(linkId)
    if (flow) {
      setStarRating(flow.estrellas)
      setReviewText(flow.texto)
      setPendingReviewId(flow.reviewId)
      setGoogleOpened(true)
      setCameFromReview(true)
    }
  }, [linkId])

  async function loadColaborador() {
    // RPC security definer: devuelve SOLO el colaborador de esta liga (evita que anon enumere
    // todo el directorio). Mismo patrón que get_punto_publico / get_hotel_publico.
    const { data, error } = await supabase
      .rpc('get_colaborador_publico', { p_link: linkId })
      .maybeSingle()

    if (error || !data) { setNotFound(true); document.title = 'tak'; return }
    setColaborador(data as Colaborador)
    document.title = `Agradece a: ${data.nombre.toLowerCase().replace(/(^|\s)\p{L}/gu, (c: string) => c.toUpperCase())} · tak!`

    const { data: hotelData, error: hotelError } = await supabase
      .rpc('get_hotel_publico', { p_hotel_id: data.hotel_id })
      .maybeSingle()

    if (hotelError) console.error('Error cargando hotel:', hotelError)
    if (hotelData) setHotel(hotelData as Hotel)

    const m = await fetchModulosPublicos((data as Colaborador).hotel_id)
    if (!m.colaboradores) { setNotFound(true); return }
    setMods(m)
    // De vuelta de Google se retoma en la propina; si no, se empieza en el menú de opciones
    if (m.propinas) setStep(leerFlow(linkId) ? 'tip' : 'landing')

    if (dockLink) {
      const { data: dock } = await supabase.rpc('get_punto_publico', { p_link: dockLink }).maybeSingle()
      // Solo si el dock es del mismo negocio que el colaborador
      const d = dock as { punto_id: string; hotel_id: string; modo: string | null } | null
      if (d && d.hotel_id === (data as Colaborador).hotel_id) {
        setPuntoId(d.punto_id)
        setDockConLugar(d.modo !== 'agradecer')
        setPlatillos(await fetchPlatillosPublicos(dockLink))
        return
      }
    }
    // Pulsera (sin dock válido): menú de todo el negocio, solo si tak! lo activó
    if (m.platillos_pulsera) setPlatillos(await fetchPlatillosPublicos(linkId, true))
  }

  // Campo extra para cada reseña: el dock de origen, si lo hay
  const origen = puntoId ? { punto_id: puntoId } : {}

  const displayAmount = customAmount ? parseFloat(customAmount) : selectedAmount
  const googleDone = googleOpened || !!(hotel && localStorage.getItem(`tak_google_${hotel.id}`))
  const googleActivo = mods.resenas_google && !!hotel?.google_place_id
  const needsGoogle = starRating >= 4 && googleActivo && !googleDone

  async function createTip(reviewIdToUpdate?: string | null) {
    if (!displayAmount || !colaborador) return
    try {
      const tipData = {
        hotel_id: colaborador.hotel_id,
        colaborador_id: colaborador.id,
        monto_total: displayAmount,
        stripe_payment_id: `manual_${Date.now()}`,
        estado: 'completado',
      }

      const { data: propina, error } = await supabase
        .from('propinas')
        .insert(tipData)
        .select().single()

      if (error) throw error

      await supabase.from('repartos').insert({
        propina_id: propina.id,
        colaborador_id: colaborador.id,
        monto: displayAmount,
        estado: 'pendiente',
      })

      if (reviewIdToUpdate) {
        // RPC: anon no puede hacer UPDATE en resenas; la función solo toca reseñas recientes de este colaborador
        const { error: linkError } = await supabase.rpc('actualizar_resena_huesped', {
          p_link: linkId, p_resena_id: reviewIdToUpdate, p_propina_id: propina.id,
        })
        if (linkError) console.error('Error ligando reseña y propina:', linkError)
      }

      return propina.id
    } catch (err) {
      console.error('Error creating tip:', err)
      return null
    }
  }

  // Los platillos van directo al negocio, aparte de la reseña del colaborador: si una falla, la otra se guarda igual. Una sola vez.
  async function guardarPlatillos() {
    if (!elegidos.length || platillosEnviadosRef.current) return
    platillosEnviadosRef.current = true
    const viaDock = !!(dockLink && puntoId)
    const error = await enviarCalificacionesPlatillos(viaDock ? dockLink! : linkId, elegidos.map(e => ({ platillo_id: e.id, estrellas: e.estrellas, comentario: e.comentario })), viaDock)
    if (error) { console.error('Error guardando calificaciones de platillos:', error); platillosEnviadosRef.current = false; throw error }
    setPlatillosGuardados(elegidos.length)
  }

  function avisarError(err: unknown) {
    const detalle = (err as { message?: string } | null)?.message
    setErrorGuardar((lang === 'es' ? 'No pudimos guardar tu reseña. Intenta de nuevo.' : "We couldn't save your review. Please try again.") + (detalle ? ` (${detalle})` : ''))
  }

  // Una reseña por hora desde este teléfono. No aplica si es la misma reseña de esta visita (se actualiza).
  function esperaPorHora() {
    if (pendingReviewId || !colaborador) return false
    const minutos = minutosParaResenar(claveResenaColaborador(linkId))
    if (!minutos) return false
    setErrorGuardar(mensajeEspera(minutos, lang, colaborador.nombre.split(' ')[0]))
    return true
  }

  function platillosIncompletos() {
    if (!faltanEstrellasPlatillos(elegidos)) return false
    setErrorPlatillos(mensajeFaltanEstrellas())
    return true
  }

  // Abre Google en el mismo gesto del usuario y guarda la reseña sin bloquear
  function handleOpenGoogleReviews() {
    if (!googleActivo || !hotel?.google_place_id || !colaborador || starRating < 4 || googleDone) return
    if (platillosIncompletos() || esperaPorHora()) return
    const texto = reviewText.trim()
    if (texto) copyToClipboard(texto)
    window.open(googleReviewUrl(hotel.google_place_id), '_blank', 'noopener')
    setCopiedNotice(!!texto)
    setGoogleOpened(true)
    setCameFromReview(true)
    if (PROPINAS) setStep('tip')
    const estrellas = starRating
    guardarFlow(linkId, { reviewId: null, estrellas, texto })
    localStorage.setItem(`tak_google_${hotel.id}`, Date.now().toString())
    localStorage.setItem(`tak_visited_${linkId}`, Date.now().toString())

    // Si fallan, se reintentan al tocar "Enviar reseña"
    guardarPlatillos().catch(() => {})
    pendingSaveRef.current = (async () => {
      try {
        // Sin .select(): el huésped anónimo no puede leer resenas, así que el id se genera aquí
        const id = crypto.randomUUID()
        const { error } = await supabase
          .from('resenas')
          .insert({
            id,
            estrellas: starRating,
            comentario: texto || null,
            publica: true,
            hotel_id: colaborador.hotel_id,
            colaborador_id: colaborador.id,
            ...origen,
          })
        if (error) throw error
        setPendingReviewId(id)
        marcarResena(claveResenaColaborador(linkId))
        guardarFlow(linkId, { reviewId: id, estrellas, texto })
        return id
      } catch (err) {
        console.error('Error saving review:', err)
        return null
      }
    })()
  }

  // Inserta la reseña o, si ya se guardó al tocar Google, la actualiza (sin duplicar)
  async function persistReview(): Promise<string | null> {
    if (!colaborador) return null
    const existingId = pendingReviewId ?? await pendingSaveRef.current
    const fields = {
      estrellas: starRating,
      comentario: reviewText.trim() || null,
      publica: googleOpened && starRating >= 4,
    }
    if (existingId) {
      // RPC: anon no puede hacer UPDATE en resenas (antes este paso no guardaba nada, en silencio)
      const { data: actualizada, error } = await supabase.rpc('actualizar_resena_huesped', {
        p_link: linkId, p_resena_id: existingId,
        p_estrellas: fields.estrellas, p_comentario: fields.comentario ?? '', p_publica: fields.publica,
      })
      if (error) throw error
      if (actualizada) return existingId
      // Si ya pasaron más de 30 min, se guarda como reseña nueva
    }
    const id = crypto.randomUUID()
    const { error } = await supabase
      .from('resenas')
      .insert({ id, ...fields, hotel_id: colaborador.hotel_id, colaborador_id: colaborador.id, ...origen })
    if (error) throw error
    return id
  }

  // Guarda platillos y reseña por separado. Al reintentar no se duplica nada: los platillos ya enviados
  // se saltan y la reseña ya guardada se actualiza (pendingReviewId).
  async function guardarTodo(): Promise<unknown> {
    let fallo: unknown = null
    try { await guardarPlatillos() } catch (err) { fallo = err }
    try {
      setPendingReviewId(await persistReview())
      marcarResena(claveResenaColaborador(linkId))
    } catch (err) {
      console.error('Error saving review:', err)
      fallo = err
    }
    return fallo
  }

  async function handleReviewWithoutTip() {
    if (!colaborador || starRating === 0) return
    if (platillosIncompletos()) return
    setErrorGuardar('')
    if (esperaPorHora()) return
    setLoading(true)
    setErrorGuardar('')
    const fallo = await guardarTodo()
    if (fallo) {
      avisarError(fallo)
      setLoading(false)
      return
    }
    borrarFlow(linkId)
    localStorage.setItem(`tak_visited_${linkId}`, Date.now().toString())
    setSuccessMessage(lang === 'es' ? '¡Gracias por tu reseña!' : 'Thank you for your review!')
    setSuccessType('review')
    setStep('success')
    setLoading(false)
  }

  async function handleReviewWithTip() {
    if (!colaborador || starRating === 0) return
    if (platillosIncompletos()) return
    setErrorGuardar('')
    if (esperaPorHora()) return
    setLoading(true)
    setErrorGuardar('')
    const fallo = await guardarTodo()
    if (fallo) {
      avisarError(fallo)
      setLoading(false)
      return
    }
    setCameFromReview(true)
    localStorage.setItem(`tak_visited_${linkId}`, Date.now().toString())
    setStep('tip')
    setLoading(false)
  }


  async function handleQuickRating() {
    if (!colaborador || starRating === 0) return
    try {
      await supabase.from('resenas').insert({
        colaborador_id: colaborador.id,
        hotel_id: colaborador.hotel_id,
        estrellas: starRating,
        comentario: null,
        publica: false,
        ...origen,
      })
      setStarRating(0)
    } catch (err) {
      console.error('Error saving quick rating:', err)
    }
  }

  async function handleTipSubmit() {
    if (!displayAmount || !colaborador) return
    setLoading(true)
    try {
      const reviewId = pendingReviewId ?? await pendingSaveRef.current
      const propinavId = await createTip(reviewId)
      if (!propinavId) throw new Error('Tip creation failed')

      if (!cameFromReview && starRating > 0) {
        await handleQuickRating()
      }

      borrarFlow(linkId)
      localStorage.setItem(`tak_visited_${linkId}`, Date.now().toString())
      setSuccessMessage((t.successTip as (name: string) => string)(colaborador.nombre))
      setSuccessType('tip')
      setStep('success')
    } catch (err) {
      console.error('Error in handleTipSubmit:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleCommentSubmit() {
    if (!colaborador || !commentText.trim()) return
    setErrorGuardar('')
    if (esperaPorHora()) return
    setLoading(true)
    setErrorGuardar('')
    // supabase-js no lanza excepción: el rechazo llega en error
    const { error } = await supabase.from('resenas').insert({
      colaborador_id: colaborador.id,
      hotel_id: colaborador.hotel_id,
      estrellas: null,
      comentario: commentText.trim(),
      publica: false,
      ...origen,
    })
    if (error) {
      console.error('Error saving comment:', error)
      avisarError(error)
      setLoading(false)
      return
    }
    marcarResena(claveResenaColaborador(linkId))
    localStorage.setItem(`tak_visited_${linkId}`, Date.now().toString())
    setSuccessMessage((t.successComment as (name: string) => string)(colaborador.nombre))
    setSuccessType('comment')
    setStep('success')
    setLoading(false)
  }

  function goBack() {
    if (step === 'landing') return
    if (step === 'tip' && cameFromReview) {
      setStep('review')
      setCameFromReview(false)
    } else {
      setStep('landing')
      setStarRating(0)
      setReviewText('')
      setCommentText('')
      setSelectedAmount(0)
      setCustomAmount('')
      setPendingReviewId(null)
      pendingSaveRef.current = null
      setGoogleOpened(false)
      setCopiedNotice(false)
      borrarFlow(linkId)
    }
  }

  const header = colaborador && (
    <>
      <div className="tk-gbar"><img src={logoUrl} alt="tak!" /><span className="tk-gbar__tag">{t.tag}</span></div>
      <header className="tk-ghead">
        <Avatar name={colaborador.nombre} src={colaborador.foto_url} size={96} />
        <div>
          <p className="tk-ghead__hello">{t.hello}</p>
          <h1 className="tk-ghead__name">{colaborador.nombre}</h1>
          <p className="tk-ghead__meta"><span>{[colaborador.puesto, hotel?.nombre].filter(Boolean).join(' · ')}</span></p>
        </div>
      </header>
    </>
  )

  const footer = <p className="tk-gfoot">{t.footer} <strong>tak!</strong></p>

  if (notFound) return (
    <div className="tk-guest">
      <div className="tk-gbar"><img src={logoUrl} alt="tak!" /></div>
      <main className="tk-gcard">
        <div className="tk-success">
          <span className="tk-empty__mark"><Icon name="error" /></span>
          <h1 className="tk-gtitle" style={{ marginBottom: 4 }}>{t.errorTitle}</h1>
          <p className="tk-muted">{t.errorSub}</p>
        </div>
        {footer}
      </main>
    </div>
  )

  if (!colaborador) return (
    <div className="tk-guest" aria-busy="true">
      <div className="tk-gbar"><img src={logoUrl} alt="tak!" /></div>
      <header className="tk-ghead" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <Skeleton h={88} w={88} r={999} />
        <Skeleton h={28} w={180} />
      </header>
      <main className="tk-gcard" style={{ gap: 12 }}>
        <Skeleton h={72} r={20} /><Skeleton h={72} r={20} /><Skeleton h={72} r={20} />
      </main>
    </div>
  )

  if (step === 'success') return (
    <div className="tk-guest">
      {header}
      <main className="tk-gcard">
        <div className="tk-success" role="status">
          <span className="tk-success__mark"><Icon name="check" /></span>
          <h1 className="tk-success__title">
            {successType === 'comment' ? t.thankYou : successType === 'review' ? (lang === 'es' ? '¡Gracias!' : 'Thank you!') : t.thankYou}
          </h1>
          <p className="tk-success__text">{successMessage}</p>
          {platillosGuardados > 0 && <p className="tk-success__text">{t.dishesThanks(platillosGuardados)}</p>}
          {puntoId && dockLink && (
            <div className="tk-gactions" style={{ width: '100%' }}>
              <Btn variant="secondary" onClick={() => { window.location.href = `/r/${encodeURIComponent(dockLink)}` }} block>{t.thankAnother}</Btn>
              {dockConLugar && <Btn variant="text" icon="star" onClick={() => { window.location.href = `/r/${encodeURIComponent(dockLink)}?lugar` }} block>{t.ratePlace}</Btn>}
            </div>
          )}
        </div>
        {footer}
      </main>
    </div>
  )

  const backBtn = step !== 'landing' && (PROPINAS || step !== 'review') ? (
    <Btn variant="text" icon="back" onClick={goBack}>{t.back}</Btn>
  ) : dockLink ? (
    <Btn variant="text" icon="back" onClick={() => { window.location.href = `/r/${encodeURIComponent(dockLink)}` }}>{t.otherPerson}</Btn>
  ) : null

  const starPicker = (small?: boolean) => (
    <div className={`tk-rate${small ? ' tk-rate--sm' : ''}`} role="group" aria-label={t.reviewTitle}>
      {[1,2,3,4,5].map(s => (
        <button key={s} type="button" onClick={() => setStarRating(s)} className={s <= starRating ? 'is-on' : undefined}
          aria-label={(t.starLabel as (n: number) => string)(s)} aria-pressed={s === starRating}>
          <Icon name="star" />
        </button>
      ))}
    </div>
  )

  const option = (onClick: () => void, icon: IconName, title: string, desc: string, featured: boolean) => (
    <button type="button" onClick={onClick} className="tk-option" data-featured={featured || undefined}>
      <span className="tk-option__icon"><Icon name={icon} /></span>
      <span>
        <span className="tk-option__title">{title}</span>
        <span className="tk-option__desc">{desc}</span>
      </span>
      <Icon name="chevronRight" className="tk-chevron" />
    </button>
  )

  return (
    <div className={step === 'landing' ? 'tk-guest' : 'tk-guest tk-guest--compact'}>

      {header}

      <main className="tk-gcard">

        {backBtn}

        {step === 'landing' && (
          <div>
            {hasVisited && <p className="tk-gnote">{t.alreadyReviewed}</p>}
            <div className="tk-options">
              {!hasVisited && option(() => setStep('review'), 'star', t.reviewTip, t.reviewTipDesc, true)}
              {option(() => setStep('tip'), 'tip', t.tipOnly, t.tipOnlyDesc, hasVisited)}
              {option(() => setStep('comment'), 'message', t.commentOnly, t.commentOnlyDesc, false)}
            </div>
          </div>
        )}

        {step === 'review' && (
          <div>
            <h2 className="tk-gtitle">{t.reviewTitle}</h2>
            {starPicker()}
            {starRating >= 4 && googleActivo && <Alert tone="success">{t.googlePublish}</Alert>}
            {starRating > 0 && starRating <= 3 && <Alert tone="neutral">{t.helpImprove}</Alert>}
            <label className="tk-field">
              <span className="tk-sr">{t.labelReview}</span>
              <textarea className="tk-textarea" placeholder={t.reviewPlaceholder} value={reviewText} onChange={e => setReviewText(e.target.value)} rows={4} />
            </label>
            <PlatillosCalificar platillos={platillos} elegidos={elegidos} marcarFaltantes={!!errorPlatillos}
              titulo={t.dishesTitle(colaborador.nombre.split(' ')[0].toLowerCase().replace(/^\p{L}/u, c => c.toUpperCase()))}
              subtitulo={t.dishesSub}
              onChange={v => { setErrorPlatillos(''); setElegidos(v) }} />
            {errorPlatillos && <Alert>{errorPlatillos}</Alert>}
            {errorGuardar && <Alert>{errorGuardar}</Alert>}
            {copiedNotice && <Alert tone="success">{t.googleCopied}</Alert>}

            <div className="tk-gactions">
              {needsGoogle && (
                <Btn variant="secondary" icon="external" onClick={handleOpenGoogleReviews} disabled={loading} block>
                  {(t.googleButton as string)}
                </Btn>
              )}

              {starRating > 0 && !PROPINAS && (
                <Btn icon={loading ? undefined : 'check'} onClick={handleReviewWithoutTip} disabled={loading} loading={loading} block>
                  {loading ? t.processing : t.sendReview}
                </Btn>
              )}
              {starRating > 0 && PROPINAS && (
                <>
                  <Btn icon={loading ? undefined : 'tip'} onClick={handleReviewWithTip} disabled={loading} loading={loading} block>
                    {loading ? t.processing : (t.tipButton as string)}
                  </Btn>
                  <Btn variant="secondary" onClick={handleReviewWithoutTip} disabled={loading} block>
                    {loading ? t.processing : (t.skipTipButton as string)}
                  </Btn>
                </>
              )}
            </div>
          </div>
        )}

        {step === 'tip' && (
          <div>
            {googleOpened && <Alert tone="success">{t.googleThenTip}</Alert>}
            {!cameFromReview && (
              <div className="tk-panel">
                <p className="tk-glabel">{t.quickRating}</p>
                {starPicker(true)}
              </div>
            )}
            <p className="tk-glabel" id="amount-label">{t.labelAmount}</p>
            <div className="tk-amounts" role="group" aria-labelledby="amount-label">
              {SUGGESTED_AMOUNTS.map(a => (
                <button key={a} type="button" className="tk-amount" aria-pressed={selectedAmount === a && !customAmount} onClick={() => { setSelectedAmount(a); setCustomAmount('') }}>
                  <span className="tk-amount__value">${a}</span>
                  <span className="tk-amount__cur">MXN</span>
                </button>
              ))}
            </div>

            <label className="tk-field" style={{ marginBottom: 24 }}>
              <span className="tk-sr">{t.customPlaceholder}</span>
              <span className="tk-input-wrap">
                <input className="tk-input" type="number" inputMode="decimal" placeholder={t.customPlaceholder} value={customAmount}
                  onChange={e => { setCustomAmount(e.target.value); setSelectedAmount(0) }} style={{ paddingRight: 64 }} />
                <span className="tk-input-wrap__suffix">MXN</span>
              </span>
            </label>

            <p className="tk-glabel" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Icon name="card" size={18} />{t.paymentDetails}</p>
            <label className="tk-field">
              <span className="tk-field__label" style={{ fontWeight: 400 }}>{t.cardName}</span>
              <input className="tk-input" type="text" autoComplete="cc-name" value={cardName} onChange={e => setCardName(e.target.value)} />
            </label>
            <label className="tk-field">
              <span className="tk-field__label" style={{ fontWeight: 400 }}>{t.cardNumber}</span>
              <input className="tk-input tk-num" type="text" inputMode="numeric" autoComplete="cc-number" placeholder="0000 0000 0000 0000" value={cardNumber} onChange={e => setCardNumber(e.target.value)} maxLength={19} />
            </label>
            <div className="tk-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <label className="tk-field">
                <span className="tk-field__label" style={{ fontWeight: 400 }}>{t.cardExpiry}</span>
                <input className="tk-input tk-num" type="text" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA" value={cardExpiry} onChange={e => setCardExpiry(e.target.value)} maxLength={5} />
              </label>
              <label className="tk-field">
                <span className="tk-field__label" style={{ fontWeight: 400 }}>{t.cardCvc}</span>
                <input className="tk-input tk-num" type="text" inputMode="numeric" autoComplete="cc-csc" placeholder="123" value={cardCvc} onChange={e => setCardCvc(e.target.value)} maxLength={4} />
              </label>
            </div>

            <div className="tk-divider">{t.labelOr}</div>
            <div className="tk-form-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {['Apple Pay','Google Pay'].map(w => (
                <Btn key={w} variant="secondary" block>{w}</Btn>
              ))}
            </div>

            {errorGuardar && <Alert>{errorGuardar}</Alert>}
            <div className="tk-paybar">
              <Btn onClick={handleTipSubmit} disabled={!displayAmount || loading} loading={loading} block>
                {loading ? t.processing : displayAmount ? (t.payBtn as (amt: number) => string)(displayAmount) : t.payBtnSelect}
              </Btn>
              {cameFromReview && (
                <Btn variant="text" onClick={handleReviewWithoutTip} disabled={loading} block>
                  {t.skipTipButton}
                </Btn>
              )}
            </div>
          </div>
        )}

        {step === 'comment' && (
          <div>
            <h2 className="tk-gtitle">{(t.commentTitle as (name: string) => string)(colaborador.nombre)}</h2>
            <label className="tk-field">
              <span className="tk-sr">{(t.commentTitle as (name: string) => string)(colaborador.nombre)}</span>
              <textarea className="tk-textarea" placeholder={t.commentPlaceholder} value={commentText} onChange={e => setCommentText(e.target.value)} rows={5} />
            </label>
            {errorGuardar && <Alert>{errorGuardar}</Alert>}
            <Btn icon={loading ? undefined : 'message'} onClick={handleCommentSubmit} disabled={!commentText.trim() || loading} loading={loading} block>
              {loading ? t.processing : t.continueBtn}
            </Btn>
          </div>
        )}

        {step !== 'landing' && step !== 'comment' && step !== 'tip' && step !== 'review' ? null : footer}
      </main>
    </div>
  )
}
