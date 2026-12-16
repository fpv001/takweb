// Una reseña por hora desde el mismo teléfono (por colaborador o por dock).
// Es solo una cortesía para el cliente normal (evita duplicados sin querer): se brinca borrando datos
// del navegador. El límite que no se puede brincar está en la base de datos (2026-12-16_resenas_limite.sql).

const HORA = 60 * 60 * 1000

export const claveResenaColaborador = (link: string) => `tak_resena_${link}`
export const claveResenaDock = (link: string) => `tak_resena_dock_${link}`

/** Minutos que faltan para poder dejar otra reseña; 0 si ya puede. */
export function minutosParaResenar(clave: string): number {
  try {
    const resta = Number(localStorage.getItem(clave) ?? 0) + HORA - Date.now()
    return resta > 0 ? Math.ceil(resta / 60000) : 0
  } catch { return 0 }
}

export function marcarResena(clave: string) {
  try { localStorage.setItem(clave, Date.now().toString()) } catch { /* modo privado sin almacenamiento */ }
}

export function mensajeEspera(minutos: number, lang: 'es' | 'en', nombre?: string) {
  return lang === 'es'
    ? `Ya dejaste una reseña${nombre ? ` a ${nombre}` : ''} hace poco. Podrás dejar otra en ${minutos} min.`
    : `You already left a review${nombre ? ` for ${nombre}` : ''} recently. You can leave another in ${minutos} min.`
}
