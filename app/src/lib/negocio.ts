import { supabase } from '@/integrations/supabase/client'

// Etiquetas visibles según el tipo de negocio. Solo cambia lo que ve el usuario:
// las tablas, columnas, rutas y roles internos siguen llamándose hotel/hotel_admin.

export type TipoNegocio = 'hotel' | 'restaurante' | 'tienda'

export function etiquetasNegocio(tipo?: string | null) {
  // 'comercio' es el valor anterior de tienda; se trata igual mientras corre la migración
  const t: TipoNegocio = tipo === 'restaurante' || tipo === 'tienda' || tipo === 'comercio' ? (tipo === 'comercio' ? 'tienda' : tipo) : 'hotel'
  switch (t) {
    case 'restaurante':
      return { tipo: t, singular: 'restaurante', singularCap: 'Restaurante', panelTitulo: 'Panel del restaurante', rolAdmin: 'Administrador', clientes: 'clientes' }
    case 'tienda':
      return { tipo: t, singular: 'tienda', singularCap: 'Tienda', panelTitulo: 'Panel de la tienda', rolAdmin: 'Administrador', clientes: 'clientes' }
    default:
      return { tipo: t, singular: 'hotel', singularCap: 'Hotel', panelTitulo: 'Panel de gerencia', rolAdmin: 'Gerente', clientes: 'huéspedes' }
  }
}

// Bienvenida que ve el gerente según el tipo: "Bienvenido a tu tienda", "…a tu restaurante", etc.
export function bienvenidaNegocio(tipo?: string | null) {
  return `Bienvenido a tu ${etiquetasNegocio(tipo).singular}`
}

// Funciones que el equipo de tak! prende o apaga por negocio (solo atlas_admin las cambia).
// colaboradores = pulseras con liga por persona; propinas = cobro dentro de esa liga.
export type Modulos = {
  docks: boolean
  colaboradores: boolean
  propinas: boolean
  resenas_google: boolean
  platillos_pulsera: boolean
  marca: boolean
}

export const MODULOS_INFO: { key: keyof Modulos; label: string; desc: string; soloRestaurante?: boolean }[] = [
  { key: 'docks', label: 'Docks de reseñas', desc: 'Puntos NFC fijos en mesas, recepción o caja.' },
  { key: 'colaboradores', label: 'Colaboradores con pulsera', desc: 'Cada persona tiene su liga y sus reseñas.' },
  { key: 'propinas', label: 'Propinas', desc: 'El cliente puede dejar propina desde la liga del colaborador.' },
  { key: 'resenas_google', label: 'Reseñas de Google', desc: 'Invita a publicar en Google las reseñas de 4 y 5 estrellas.' },
  { key: 'platillos_pulsera', label: 'Platillos en la pulsera', desc: 'Muestra el menú para calificar platillos en la liga del colaborador.', soloRestaurante: true },
  { key: 'marca', label: 'Liga con su marca', desc: 'La liga de pulseras y docks muestra el logo del negocio, by tak!.' },
]

export function modulosPorDefecto(tipo?: string | null): Modulos {
  const t = etiquetasNegocio(tipo).tipo
  return { docks: true, colaboradores: t !== 'tienda', propinas: false, resenas_google: true, platillos_pulsera: false, marca: false }
}

type ModulosGuardados = Partial<Modulos> | null | undefined

export function modulosDe(hotel: { modulos?: ModulosGuardados } | null | undefined): Modulos {
  const m = hotel?.modulos ?? {}
  // Formato anterior: "propinas" significaba colaboradores con pulsera y no había cobro aparte
  const legado = m.colaboradores === undefined
  return {
    docks: m.docks ?? true,
    colaboradores: m.colaboradores ?? m.propinas ?? true,
    propinas: legado ? false : (m.propinas ?? false),
    resenas_google: m.resenas_google ?? true,
    platillos_pulsera: m.platillos_pulsera ?? false,
    marca: m.marca ?? false,
  }
}

// Nombre del plan según módulos activos (se muestra en admin; el precio se captura aparte)
export function nombrePlan(m: Modulos) {
  const partes = [m.docks && 'Docks', m.colaboradores && 'Pulseras', m.colaboradores && m.propinas && 'propinas', m.marca && 'Marca'].filter(Boolean)
  return partes.length ? partes.join(' + ') : 'Sin módulos'
}

export const TIPOS_NEGOCIO: { value: TipoNegocio; label: string }[] = [
  { value: 'hotel', label: 'Hotel' },
  { value: 'restaurante', label: 'Restaurante' },
  { value: 'tienda', label: 'Tienda' },
]

// Lo que la liga pública necesita saber del negocio. Si la RPC aún no existe en la BD,
// se queda en lo seguro: sin propinas, sin platillos en pulsera, sin marca, Google como siempre.
// logo_url y colores solo llegan cuando la marca está prendida.
export type ModulosPublicos = Pick<Modulos, 'colaboradores' | 'propinas' | 'resenas_google' | 'platillos_pulsera' | 'marca'> & { logo_url: string | null; color_fondo: string | null; color_acento: string | null }
export const MODULOS_PUBLICOS_SEGUROS: ModulosPublicos = { colaboradores: true, propinas: false, resenas_google: true, platillos_pulsera: false, marca: false, logo_url: null, color_fondo: null, color_acento: null }

export async function fetchModulosPublicos(hotelId: string): Promise<ModulosPublicos> {
  const { data, error } = await supabase.rpc('get_modulos_publicos', { p_hotel_id: hotelId })
  if (error || !data) { if (error) console.error('Error cargando módulos:', error); return MODULOS_PUBLICOS_SEGUROS }
  return { ...MODULOS_PUBLICOS_SEGUROS, ...(data as Partial<ModulosPublicos>) }
}

// true mientras la BD no tenga la migración de módulos (2026-12-15): la RPC pública aún no existe
export async function migracionModulosPendiente() {
  const { error } = await supabase.rpc('get_modulos_publicos', { p_hotel_id: '00000000-0000-0000-0000-000000000000' })
  return !!error
}

// true si el color es claro: la liga pasa a texto oscuro para que se lea
export function colorClaro(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45
}
