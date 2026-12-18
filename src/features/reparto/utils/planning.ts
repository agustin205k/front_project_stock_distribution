import type { Client, Zone } from '@/features/clientes/types'
import type { Order } from '@/features/pedidos/types'
import type { DeliveryStop, StopCandidate } from '../types'
import { clientsForZones, WEEK_DAYS, zonesForDay } from './deliveryClients'

const TIME_ZONE = 'America/Argentina/Buenos_Aires'

// Fecha de hoy en Argentina como AAAA-MM-DD, el formato de <input type="date">.
export function todayInputValue(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: TIME_ZONE })
}

// Se manda el mediodía de Argentina: con la medianoche UTC el reparto quedaría en el día anterior.
export function deliveryDate(day: string): string {
  return new Date(`${day}T12:00:00-03:00`).toISOString()
}

// Pedidos confirmados que no están en ninguna parada. Si la parada se omitió, el pedido se puede reprogramar.
export function unassignedOrders(orders: Order[], stops: DeliveryStop[]): Order[] {
  const assigned = new Set(
    stops.filter((stop) => stop.status !== 'OMITIDO').map((stop) => stop.order),
  )
  return orders.filter((order) => order.status === 'CONFIRMADO' && !assigned.has(order._id))
}

// Una parada por pedido, más los clientes sin pedido de las zonas que se visitan ese día.
export function stopCandidates(
  day: string,
  orders: Order[],
  clients: Client[],
  zones: Zone[],
): StopCandidate[] {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay()
  const weekDay = WEEK_DAYS.find((item) => item.weekday === weekday)
  const zoneIds = weekDay ? zonesForDay(zones, weekDay.value).map((zone) => zone._id) : []
  const clientsById = new Map(clients.map((client) => [client._id, client]))

  const candidates: StopCandidate[] = []
  const withOrder = new Set<string>()
  for (const order of orders) {
    const client = order.client && clientsById.get(order.client._id)
    if (!client) continue
    withOrder.add(client._id)
    candidates.push(toCandidate(client, order._id))
  }
  for (const client of clientsForZones(clients, zoneIds)) {
    if (!withOrder.has(client._id)) candidates.push(toCandidate(client))
  }

  return candidates.sort(
    (a, b) => (a.zone ?? '').localeCompare(b.zone ?? '') || a.name.localeCompare(b.name),
  )
}

function toCandidate(client: Client, orderId?: string): StopCandidate {
  return {
    key: orderId ?? client._id,
    clientId: client._id,
    orderId,
    name: client.name,
    address: client.address,
    zone: client.zone?.name,
  }
}
