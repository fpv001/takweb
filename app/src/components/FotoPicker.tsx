import { useEffect, useRef, useState } from 'react'
import { Avatar, Btn } from '@/components/UI'
import { Icon } from '@/components/Icon'
import { AjustarFoto } from '@/components/AjustarFoto'

// Selector de foto de perfil para formularios. No sube nada: devuelve el archivo elegido y el
// formulario lo sube al guardar (así funciona también al crear, cuando aún no hay id).
//   value    -> foto actual guardada (URL) o null
//   file     -> archivo elegido y aún sin guardar
//   onChange -> nuevo archivo, o null + quitar=true para borrar la foto

type Props = {
  nombre: string
  value: string | null
  file: File | null
  quitada?: boolean
  onChange: (file: File | null, quitar?: boolean) => void
  size?: number
}

export function FotoPicker({ nombre, value, file, quitada, onChange, size = 72 }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  // original: foto completa elegida (sin recortar) para poder volver a acomodarla; ajustando: editor abierto
  const [original, setOriginal] = useState<string | null>(null)
  const [ajustando, setAjustando] = useState<string | null>(null)

  useEffect(() => () => { if (original) URL.revokeObjectURL(original) }, [original])

  function elegir(f: File | undefined) {
    if (ref.current) ref.current.value = ''
    if (!f) return
    setAjustando(URL.createObjectURL(f))
  }

  function cancelar() {
    if (ajustando && ajustando !== original && ajustando !== value) URL.revokeObjectURL(ajustando)
    setAjustando(null)
  }

  function listo(f: File) {
    if (ajustando !== value) setOriginal(ajustando)
    setAjustando(null)
    onChange(f)
  }

  useEffect(() => {
    if (!file) { setPreview(null); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const src = preview ?? (quitada ? null : value)

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
      <div className="tk-dossier__photo">
        <Avatar name={nombre || '?'} src={src} size={size} />
        <button type="button" className="tk-dossier__cam" aria-label="Elegir foto" title="Elegir foto" onClick={() => ref.current?.click()}>
          <Icon name="camera" />
        </button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
        <Btn small variant="secondary" icon="camera" onClick={() => ref.current?.click()}>{src ? 'Cambiar foto' : 'Subir foto'}</Btn>
        {src && <Btn small variant="secondary" onClick={() => setAjustando(file ? (original ?? preview) : value)}>Acomodar foto</Btn>}
        {src && <Btn small variant="text" icon="trash" onClick={() => { onChange(null, true); setOriginal(null) }}>Quitar</Btn>}
        <span className="tk-muted" style={{ fontSize: 12 }}>Desde tu galería o cámara. Después puedes moverla y acercarla.</span>
      </div>
      <input ref={ref} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={e => elegir(e.target.files?.[0])} />
      {ajustando && <AjustarFoto src={ajustando} redondo onCancel={cancelar} onListo={listo} />}
    </div>
  )
}
