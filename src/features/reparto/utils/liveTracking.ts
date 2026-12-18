import type { LatestPosition } from '../types'

// Cada cuánto el administrador consulta la última posición del camión.
export const LIVE_POLL_MS = 10_000

// El chofer envía su posición como máximo cada 2 minutos (MAX_SEND_INTERVAL_MS en tracking.ts);
// pasado este tiempo sin novedades se considera que la ubicación está desactualizada.
export const STALE_AFTER_MS = 180_000

// Edad de la posición en milisegundos, o null si la fecha no es válida.
export function positionAgeMs(position: LatestPosition, now = Date.now()): number | null {
  const time = new Date(position.at).getTime()
  return Number.isNaN(time) ? null : Math.max(0, now - time)
}

export function isPositionStale(position: LatestPosition, now = Date.now()): boolean {
  const age = positionAgeMs(position, now)
  return age === null || age > STALE_AFTER_MS
}

// «hace 12 s», «hace 3 min», «hace 2 h 5 min».
export function formatAge(ageMs: number | null): string {
  if (ageMs === null) return 'sin dato'
  const seconds = Math.round(ageMs / 1000)
  if (seconds < 60) return `hace ${seconds} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `hace ${hours} h` : `hace ${hours} h ${rest} min`
}
