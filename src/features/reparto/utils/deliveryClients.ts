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
// una zona activa ya tenga configurado (así lunes o domingo aparecen en cuanto una zona los usa).
export function availableDays(zones: Zone[]): WeekDay[] {
  return WEEK_DAYS.filter(
    (day) =>
      ENABLED_DELIVERY_DAYS.includes(day.value) ||
      zones.some((zone) => zone.active && zone.deliveryDays.includes(day.value)),
  )
}

export function dayFromDate(
  date: Date,
  allowed: readonly DeliveryDay[] = ENABLED_DELIVERY_DAYS,
): DeliveryDay | null {
  const day = WEEK_DAYS.find((item) => item.weekday === date.getDay())
  return day && allowed.includes(day.value) ? day.value : null
}

export function zonesForDay(zones: Zone[], day: DeliveryDay): Zone[] {
  return zones.filter((zone) => zone.active && zone.deliveryDays.includes(day))
}

export function clientsForZones(clients: Client[], zoneIds: string[]): Client[] {
  return clients.filter((client) => client.active && !!client.zone && zoneIds.includes(client.zone._id))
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
