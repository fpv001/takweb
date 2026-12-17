// Convierte un canvas en una imagen ligera para subir.
// WebP primero; Safari (iPhone/Mac) no sabe crear WebP y entrega PNG sin comprimir (300 KB–1 MB),
// así que en ese caso se usa JPEG, que sí comprime en todos los navegadores.

export type ImagenLigera = { blob: Blob; tipo: 'image/webp' | 'image/jpeg'; ext: 'webp' | 'jpg' }

function aBlob(canvas: HTMLCanvasElement, tipo: string, calidad: number) {
  return new Promise<Blob | null>(r => canvas.toBlob(r, tipo, calidad))
}

export async function imagenLigera(canvas: HTMLCanvasElement, calidad = 0.82): Promise<ImagenLigera> {
  const webp = await aBlob(canvas, 'image/webp', calidad)
  if (webp?.type === 'image/webp') return { blob: webp, tipo: 'image/webp', ext: 'webp' }
  const jpeg = await aBlob(canvas, 'image/jpeg', calidad)
  if (!jpeg) throw new Error('No se pudo procesar la foto')
  return { blob: jpeg, tipo: 'image/jpeg', ext: 'jpg' }
}
