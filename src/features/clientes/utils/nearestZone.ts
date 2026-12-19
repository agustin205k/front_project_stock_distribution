import { distanceKm } from '@/features/reparto/utils/proximity'
import type { Zone } from '../types'

// Zona activa cuyo centro queda más cerca del punto. Las que no tienen centro cargado no cuentan.
export function nearestZone(point: { lat: number; lng: number }, zones: Zone[]): Zone | null {
  let nearest: Zone | null = null
  let shortest = Infinity
  for (const zone of zones) {
    const distance = zone.active ? distanceKm(point, zone) : null
    if (distance !== null && distance < shortest) {
      nearest = zone
      shortest = distance
    }
  }
  return nearest
}
