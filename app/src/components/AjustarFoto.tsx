import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { Btn } from '@/components/UI'

// Editor para acomodar una foto antes de guardarla (como al poner foto de perfil en Facebook):
// se arrastra para moverla y se acerca/aleja con la barra, pellizcando o con la rueda del ratón.
// Devuelve un archivo cuadrado ya recortado; el resto del flujo (comprimir y subir) no cambia.
//   src      -> URL de la foto (objectURL de un archivo nuevo o la URL pública de la ya guardada)
//   redondo  -> muestra la guía en círculo (fotos de perfil)

type Props = {
  src: string
  redondo?: boolean
  titulo?: string
  onCancel: () => void
  onListo: (file: File) => void
}

const SALIDA = 1080
const ZOOM_MAX = 4

export function AjustarFoto({ src, redondo, titulo = 'Acomoda la foto', onCancel, onListo }: Props) {
  const marcoRef = useRef<HTMLDivElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [lado, setLado] = useState(300)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const pellizco = useRef<{ dist: number; zoom: number } | null>(null)

  // Carga la imagen (crossOrigin para poder recortar también la foto ya guardada)
  useEffect(() => {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.onload = () => setImg(i)
    i.onerror = () => setError('No se pudo abrir la foto. Prueba con otra.')
    // Foto ya guardada: se pide con un parámetro extra para no usar la copia en caché que el
    // navegador cargó sin permiso de recorte (Safari/iPhone la rechaza y no deja acomodarla)
    i.src = /^https?:/.test(src) ? src + (src.includes('?') ? '&' : '?') + 'ajustar=' + Date.now() : src
  }, [src])

  // Tamaño del cuadro según la pantalla
  useEffect(() => {
    const medir = () => setLado(marcoRef.current?.clientWidth || 300)
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [img])

  // Escape cierra solo este editor, no el formulario que está detrás
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onCancel() }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onCancel])

  const base = img ? Math.max(lado / img.naturalWidth, lado / img.naturalHeight) : 1
  const escala = base * zoom
  const ancho = img ? img.naturalWidth * escala : lado
  const alto = img ? img.naturalHeight * escala : lado

  function limitar(p: { x: number; y: number }, w = ancho, h = alto) {
    const mx = Math.max(0, (w - lado) / 2)
    const my = Math.max(0, (h - lado) / 2)
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) }
  }

  function cambiarZoom(z: number) {
    const nz = Math.min(ZOOM_MAX, Math.max(1, z))
    if (!img) return setZoom(nz)
    const f = nz / zoom
    const s = base * nz
    setZoom(nz)
    setPos(p => limitar({ x: p.x * f, y: p.y * f }, img.naturalWidth * s, img.naturalHeight * s))
  }

  function onDown(e: RPointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (punteros.current.size === 2) {
      const [a, b] = [...punteros.current.values()]
      pellizco.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom }
    }
  }

  function onMove(e: RPointerEvent<HTMLDivElement>) {
    const antes = punteros.current.get(e.pointerId)
    if (!antes) return
    const ahora = { x: e.clientX, y: e.clientY }
    punteros.current.set(e.pointerId, ahora)
    if (punteros.current.size === 2 && pellizco.current) {
      const [a, b] = [...punteros.current.values()]
      cambiarZoom(pellizco.current.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pellizco.current.dist)
    } else if (punteros.current.size === 1) {
      setPos(p => limitar({ x: p.x + ahora.x - antes.x, y: p.y + ahora.y - antes.y }))
    }
  }

  function onUp(e: RPointerEvent<HTMLDivElement>) {
    punteros.current.delete(e.pointerId)
    if (punteros.current.size < 2) pellizco.current = null
  }

  async function listo() {
    if (!img) return
    setGuardando(true)
    try {
      const izq = (lado - ancho) / 2 + pos.x
      const arriba = (lado - alto) / 2 + pos.y
      const sx = -izq / escala
      const sy = -arriba / escala
      const sl = lado / escala
      const destino = Math.round(Math.min(SALIDA, sl))
      const canvas = document.createElement('canvas')
      canvas.width = destino
      canvas.height = destino
      const ctx = canvas.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, sx, sy, sl, sl, 0, 0, destino, destino)
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.92))
      if (!blob) throw new Error()
      onListo(new File([blob], 'foto.jpg', { type: 'image/jpeg' }))
    } catch {
      setError('No se pudo recortar la foto. Prueba con otra.')
      setGuardando(false)
    }
  }

  return createPortal(
    <div className="tk-modal tk-crop">
      <div className="tk-modal__scrim" onClick={onCancel} />
      <div role="dialog" aria-modal="true" aria-label={titulo} className="tk-modal__panel tk-crop__panel">
        <div className="tk-modal__head"><h2 className="tk-modal__title">{titulo}</h2></div>
        <div className="tk-modal__body">
          <div ref={marcoRef} className={'tk-crop__frame' + (redondo ? ' tk-crop__frame--round' : '')}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            onWheel={e => cambiarZoom(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))}>
            {img && (
              <img src={img.src} alt="" draggable={false} style={{
                width: ancho, height: alto,
                transform: `translate(${(lado - ancho) / 2 + pos.x}px, ${(lado - alto) / 2 + pos.y}px)`,
              }} />
            )}
          </div>
          <p className="tk-crop__hint">Arrastra la foto para acomodarla. Pellizca o usa la barra para acercar.</p>
          <input className="tk-crop__zoom" type="range" min={1} max={ZOOM_MAX} step={0.01} value={zoom}
            aria-label="Acercar o alejar" onChange={e => cambiarZoom(Number(e.target.value))} disabled={!img} />
          {error && <p className="tk-field__hint" style={{ color: 'var(--danger)' }}>{error}</p>}
          <div className="tk-modal__actions">
            <Btn variant="secondary" onClick={onCancel}>Cancelar</Btn>
            <Btn onClick={listo} disabled={!img} loading={guardando}>Listo</Btn>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
