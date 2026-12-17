import { supabase } from '@/integrations/supabase/client'
import { imagenLigera, type ImagenLigera } from '@/lib/imagen'

export type Platillo = {
  id: string
  hotel_id: string
  sucursal_id: string | null
  nombre: string
  descripcion: string | null
  foto_path: string | null
  activo: boolean
  orden: number
  created_at: string
}

export type PlatilloPublico = Pick<Platillo, 'id' | 'nombre' | 'descripcion' | 'foto_path'>

export type CalificacionPlatillo = {
  id: string
  resena_id: string | null
  platillo_id: string
  estrellas: number
  comentario: string | null
  created_at: string
}

export type CalificacionNueva = { platillo_id: string; estrellas: number; comentario: string }

const BUCKET = 'platillos'

export function fotoPlatilloUrl(path: string | null) {
  if (!path) return null
  // Ruta del propio sitio (fotos del demo en public/)
  if (path.startsWith('/')) return path
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

// porColaborador: la liga es de una pulsera (/tip sin dock), no de un dock
export async function fetchPlatillosPublicos(link: string, porColaborador = false): Promise<PlatilloPublico[]> {
  const { data, error } = await supabase.rpc(porColaborador ? 'get_platillos_colaborador' : 'get_platillos_publicos', { p_link: link })
  if (error) { console.error('Error cargando platillos:', error); return [] }
  return (data as PlatilloPublico[]) ?? []
}

// Las calificaciones van directo al negocio, sin ligarse a una reseña ni a un colaborador.
// esDock: la liga es de un dock; si no, de la pulsera de un colaborador.
export async function enviarCalificacionesPlatillos(link: string, items: CalificacionNueva[], esDock: boolean) {
  const { error } = await supabase.rpc('guardar_platillos', {
    p_link: link,
    p_dock: esDock,
    p_items: items.map(i => ({ platillo_id: i.platillo_id, estrellas: i.estrellas, comentario: i.comentario.trim() || null })),
  })
  return error
}

// Reduce la foto a 800 px de lado mayor en WebP (JPEG en Safari): carga rápida en el teléfono del cliente
const LADO_MAX = 800

async function comprimir(file: Blob): Promise<ImagenLigera> {
  const bmp = await createImageBitmap(file)
  const escala = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * escala)
  canvas.height = Math.round(bmp.height * escala)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return imagenLigera(canvas, 0.82)
}

export async function subirFotoPlatillo(hotelId: string, file: Blob): Promise<string> {
  const { blob, tipo, ext } = await comprimir(file)
  const path = `${hotelId}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: tipo, cacheControl: '31536000' })
  if (error) throw new Error(error.message)
  return path
}

// Fotos subidas antes de la corrección de Safari: PNG o muy pesadas. Pasar de esto hace lenta la página del cliente.
const PESO_MAX = 150 * 1024

export async function fotoPesada(path: string): Promise<boolean> {
  try {
    const r = await fetch(fotoPlatilloUrl(path)!, { method: 'HEAD' })
    const peso = Number(r.headers.get('content-length') ?? 0)
    return r.ok && (r.headers.get('content-type') === 'image/png' || peso > PESO_MAX)
  } catch { return false }
}

// Vuelve a comprimir una foto ya subida y devuelve la ruta nueva (la vieja la borra quien llama, ya guardado el cambio)
export async function optimizarFotoPlatillo(hotelId: string, path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).download(path)
  if (error || !data) throw new Error(error?.message ?? 'No se pudo descargar la foto')
  return subirFotoPlatillo(hotelId, data)
}

export async function borrarFotoPlatillo(path: string) {
  await supabase.storage.from(BUCKET).remove([path])
}
