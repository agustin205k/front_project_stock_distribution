import type { DeliveryStop, StopStatus } from '../types'
import { distanceKm, isValidPoint, sortByProximity, type Point } from './proximity'

export const STOP_STATUS_LABELS: Record<StopStatus, string> = {
  PENDIENTE: 'Pendiente',
  VISITADO: 'Visitado',
  NO_COMPRO: 'No compró',
  VOLVER_MAS_TARDE: 'Volver más tarde',
  OMITIDO: 'Omitido',
}

export interface OrderedStop {
  stop: DeliveryStop
  number: number | null // número de parada (pendientes y paradas para repasar)
  distanceKm: number | null // desde el punto anterior; solo con origen válido
  point: { lat: number; lng: number } | null
  revisit: boolean // parada pospuesta («Volver más tarde»), pendiente de repaso
}

function clientPoint(stop: DeliveryStop): Point | null {
  return typeof stop.client === 'string' ? null : stop.client
}

export function stopPoint(stop: DeliveryStop): { lat: number; lng: number } | null {
  const client = clientPoint(stop)
  return isValidPoint(client) ? { lat: client.lat, lng: client.lng } : null
}

// Orden de presentación de las paradas de un reparto (no cambia `orderIndex` ni la base):
// 1. Pendientes por cercanía (vecino más cercano desde el origen).
// 2. Paradas para repasar («Volver más tarde»), también por cercanía a partir de la última
//    parada, con la numeración a continuación: siguen en la ruta hasta que se las atienda.
// 3. Las ya completadas (visitadas, sin compra) u omitidas, en su orden original y sin número.
// Sin origen válido, la ruta parte de la primera parada pendiente con coordenadas según el
// `orderIndex` planificado, y no se muestran distancias. Las paradas sin coordenadas
// quedan al final de su grupo, conservando su orden.
export function orderDeliveryStops(stops: readonly DeliveryStop[], origin?: Point | null): OrderedStop[] {
  const byPlan = [...stops].sort((a, b) => a.orderIndex - b.orderIndex)
  const pending = byPlan.filter((stop) => stop.status === 'PENDIENTE')
  const toRevisit = byPlan.filter((stop) => stop.status === 'VOLVER_MAS_TARDE')
  const finished = byPlan.filter((stop) => stop.status !== 'PENDIENTE' && stop.status !== 'VOLVER_MAS_TARDE')

  // Las distancias solo se calculan con un origen válido.
  const hasOrigin = isValidPoint(origin)
  let previous: Point | null = hasOrigin ? origin : null
  let count = 0

  const place = (stop: DeliveryStop, revisit: boolean): OrderedStop => {
    const point = stopPoint(stop)
    const leg = hasOrigin && previous && point ? distanceKm(previous, point) : null
    if (point) previous = point
    count++
    return { stop, number: count, distanceKm: leg, point, revisit }
  }

  const result: OrderedStop[] = sortByProximity(pending, clientPoint, origin).map((stop) => place(stop, false))
  result.push(...sortByProximity(toRevisit, clientPoint, previous).map((stop) => place(stop, true)))

  for (const stop of finished) {
    result.push({ stop, number: null, distanceKm: null, point: stopPoint(stop), revisit: false })
  }
  return result
}
