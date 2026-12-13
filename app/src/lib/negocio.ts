// Etiquetas visibles según el tipo de negocio. Solo cambia lo que ve el usuario:
// las tablas, columnas, rutas y roles internos siguen llamándose hotel/hotel_admin.

export type TipoNegocio = 'hotel' | 'restaurante' | 'tienda'

export function etiquetasNegocio(tipo?: string | null) {
  // 'comercio' es el valor anterior de tienda; se trata igual mientras corre la migración
  const t: TipoNegocio = tipo === 'restaurante' || tipo === 'tienda' || tipo === 'comercio' ? (tipo === 'comercio' ? 'tienda' : tipo) : 'hotel'
  switch (t) {
    case 'restaurante':
      return { tipo: t, singular: 'restaurante', singularCap: 'Restaurante', panelTitulo: 'Panel del restaurante', rolAdmin: 'Administrador' }
    case 'tienda':
      return { tipo: t, singular: 'tienda', singularCap: 'Tienda', panelTitulo: 'Panel de la tienda', rolAdmin: 'Administrador' }
    default:
      return { tipo: t, singular: 'hotel', singularCap: 'Hotel', panelTitulo: 'Panel de gerencia', rolAdmin: 'Gerente' }
  }
}

// Bienvenida que ve el gerente según el tipo: "Bienvenido a tu tienda", "…a tu restaurante", etc.
export function bienvenidaNegocio(tipo?: string | null) {
  return `Bienvenido a tu ${etiquetasNegocio(tipo).singular}`
}

// Módulos que se activan por defecto al dar de alta un negocio de cada tipo.
// propinas = módulo de equipo (colaboradores con pulsera/NFC). Docks = reseñas por NFC.
// pedir_resena / pedir_propina = lo que ve el cliente al agradecer a alguien del equipo.
export type Modulos = { docks: boolean; propinas: boolean; pedir_resena: boolean; pedir_propina: boolean }

export function modulosPorDefecto(tipo?: string | null): Modulos {
  const t = etiquetasNegocio(tipo).tipo
  // Las propinas con pago aún no están conectadas (Conekta): los negocios nuevos arrancan solo con reseñas
  return { docks: true, propinas: t !== 'tienda', pedir_resena: true, pedir_propina: false }
}

export function modulosDe(hotel: { modulos?: Partial<Modulos> | null } | null | undefined): Modulos {
  return { docks: true, propinas: true, pedir_resena: true, pedir_propina: true, ...(hotel?.modulos ?? {}) }
}

// Qué se le pide al cliente cuando toca la pulsera o elige a alguien en un dock
export type FlujoCliente = 'ambos' | 'resena' | 'propina'

export function flujoDe(m: Pick<Modulos, 'pedir_resena' | 'pedir_propina'>): FlujoCliente {
  if (m.pedir_resena && m.pedir_propina) return 'ambos'
  return m.pedir_propina ? 'propina' : 'resena'
}

export function camposFlujo(f: FlujoCliente): Pick<Modulos, 'pedir_resena' | 'pedir_propina'> {
  return { pedir_resena: f !== 'propina', pedir_propina: f !== 'resena' }
}

export const OPCIONES_FLUJO: { value: FlujoCliente; label: string; desc: string }[] = [
  { value: 'ambos', label: 'Reseñas y propinas', desc: 'El cliente califica y puede dejar propina' },
  { value: 'resena', label: 'Solo reseñas', desc: 'El cliente califica; no se muestra nada de propinas' },
  { value: 'propina', label: 'Solo propinas', desc: 'El cliente deja propina; no se le pide reseña' },
]

// Nombre del plan según módulos activos (se muestra en admin; el precio se captura aparte)
export function nombrePlan(m: Modulos) {
  if (m.docks && m.propinas) return 'Docks + equipo'
  if (m.propinas) return 'Solo equipo'
  return 'Solo docks'
}

export const TIPOS_NEGOCIO: { value: TipoNegocio; label: string }[] = [
  { value: 'hotel', label: 'Hotel' },
  { value: 'restaurante', label: 'Restaurante' },
  { value: 'tienda', label: 'Tienda' },
]
