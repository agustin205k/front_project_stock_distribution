import type { Client, Zone } from '@/features/clientes/types'

// Los siete días de la semana. `weekday` es el valor de Date#getDay() (0 = domingo).
// Los valores deben coincidir con los del enum DeliveryDay del backend.
export const WEEK_DAYS = [
  { value: 'LUNES', label: 'Lunes', weekday: 1 },
  { value: 'MARTES', label: 'Martes', weekday: 2 },
  { value: 'MIERCOLES', label: 'Miércoles', weekday: 3 },
  { value: 'JUEVES', label: 'Jueves', weekday: 4 },
  { value: 'VIERNES', label: 'Viernes', weekday: 5 },
  { value: 'SABADO', label: 'Sábado', weekday: 6 },
  { value: 'DOMINGO', label: 'Domingo', weekday: 0 },
] as const

export type DeliveryDay = (typeof WEEK_DAYS)[number]['value']

// Días en los que hoy se reparte. Para habilitar lunes o domingo alcanza con agregarlos acá.
export const ENABLED_DELIVERY_DAYS: readonly DeliveryDay[] = [
  'MARTES',
  'MIERCOLES',
  'JUEVES',
  'VIERNES',
  'SABADO',
]

export type MappableClient = Client & { lat: number; lng: number }

export type WeekDay = (typeof WEEK_DAYS)[number]

// Días que se ofrecen en el selector: los habilitados por defecto más cualquier día que
// un cliente activo ya tenga marcado (así lunes o domingo aparecen en cuanto alguien los usa).
export function availableDays(clients: Client[]): WeekDay[] {
  return WEEK_DAYS.filter(
    (day) =>
      ENABLED_DELIVERY_DAYS.includes(day.value) ||
      clients.some((client) => client.active && client.deliveryDay === day.value),
  )
}

export function dayFromDate(
  date: Date,
  allowed: readonly DeliveryDay[] = ENABLED_DELIVERY_DAYS,
): DeliveryDay | null {
  const day = WEEK_DAYS.find((item) => item.weekday === date.getDay())
  return day && allowed.includes(day.value) ? day.value : null
}

// Clientes activos a los que se les reparte ese día (lo marca cada cliente en Clientes).
export function clientsForDay(clients: Client[], day: DeliveryDay): Client[] {
  return clients.filter((client) => client.active && client.deliveryDay === day)
}

// Municipios (configuración de reparto de cada uno) de una lista de clientes, sin repetir y por nombre.
export function zonesOfClients(clients: Client[]): Zone[] {
  const byId = new Map<string, Zone>()
  for (const client of clients) {
    if (client.zone) byId.set(client.zone._id, client.zone)
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function hasCoordinates(client: Client): client is MappableClient {
  const { lat, lng } = client
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  )
}
