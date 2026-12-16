import type { DeliveryStop } from '../types'
import { distanceKm, isValidPoint, sortByProximity, type Point } from './proximity'

export interface OrderedStop {
  stop: DeliveryStop
  number: number | null // número de parada (solo las pendientes)
  distanceKm: number | null // desde el punto anterior; solo con origen válido
  point: { lat: number; lng: number } | null
}

function clientPoint(stop: DeliveryStop): Point | null {
  return typeof stop.client === 'string' ? null : stop.client
}

export function stopPoint(stop: DeliveryStop): { lat: number; lng: number } | null {
  const client = clientPoint(stop)
  return isValidPoint(client) ? { lat: client.lat, lng: client.lng } : null
}

// Orden de presentación de las paradas de un reparto (no cambia `orderIndex` ni la base):
// primero las pendientes por cercanía (vecino más cercano desde el origen) y después las ya
// visitadas u omitidas, en su orden original.
// Sin origen válido, la ruta parte de la primera parada pendiente con coordenadas según el
// `orderIndex` planificado, y no se muestran distancias. Las paradas sin coordenadas
// quedan al final de las pendientes, conservando su orden.
export function orderDeliveryStops(stops: readonly DeliveryStop[], origin?: Point | null): OrderedStop[] {
  const byPlan = [...stops].sort((a, b) => a.orderIndex - b.orderIndex)
  const pending = byPlan.filter((stop) => stop.status === 'PENDIENTE')
  const finished = byPlan.filter((stop) => stop.status !== 'PENDIENTE')

  const sorted = sortByProximity(pending, clientPoint, origin)
  // Las distancias solo se calculan con un origen válido.
  const hasOrigin = isValidPoint(origin)
  let previous: Point | null = hasOrigin ? origin : null

  const result: OrderedStop[] = sorted.map((stop, index) => {
    const point = stopPoint(stop)
    const leg = hasOrigin && previous && point ? distanceKm(previous, point) : null
    if (point) previous = point
    return { stop, number: index + 1, distanceKm: leg, point }
  })

  for (const stop of finished) {
    result.push({ stop, number: null, distanceKm: null, point: stopPoint(stop) })
  }
  return result
}
