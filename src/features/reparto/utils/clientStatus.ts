import type { ClientOrderSummary, DeliveryStop, PreviousVisit, StopStatus } from '../types'

// Mismo criterio que el backend: visitas y pedidos de los últimos 14 días.
export const LOOKBACK_DAYS = 14

// Id del cliente de una parada, venga poblado o como string.
export function stopClientId(stop: DeliveryStop): string {
  return typeof stop.client === 'string' ? stop.client : stop.client._id
}

export function indexByClient<T extends { client: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((item) => [item.client, item]))
}

function formatDay(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString([], { day: '2-digit', month: '2-digit' })
}

const OUTCOME_LABELS: Partial<Record<StopStatus, string>> = {
  VISITADO: 'compró',
  NO_COMPRO: 'no compró',
}

// «Ya fue visitado el 16/12 (no compró)».
export function previousVisitText(visit: PreviousVisit): string {
  const outcome = OUTCOME_LABELS[visit.status]
  const day = formatDay(visit.visitedAt)
  return `Ya fue visitado${day ? ` el ${day}` : ' en otro día'}${outcome ? ` (${outcome})` : ''}`
}

// «1 pedido» / «3 pedidos».
export function ordersText(summary: ClientOrderSummary): string {
  return summary.count === 1 ? '1 pedido reciente' : `${summary.count} pedidos recientes`
}
