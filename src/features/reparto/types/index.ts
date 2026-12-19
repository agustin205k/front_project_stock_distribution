import type { UserRole } from '@/features/auth/types'

export type DeliveryStatus = 'PLANIFICADO' | 'EN_RUTA' | 'FINALIZADO' | 'RENDIDO'
export type StopStatus = 'PENDIENTE' | 'VISITADO' | 'NO_COMPRO' | 'VOLVER_MAS_TARDE' | 'OMITIDO'

export interface Delivery {
  _id: string
  driver?: { _id: string; name: string; email: string } | string | null
  date: string
  status: DeliveryStatus
  vehicle?: string
}

export interface DeliveryInput {
  driver: string
  date: string
  vehicle?: string
}

// Usuario que puede llevar un reparto (GET /users).
export interface Driver {
  _id: string
  name: string
  role: UserRole
  active: boolean
}

export interface DeliveryStop {
  _id: string
  client:
    | { _id: string; name: string; address?: string; phone?: string; lat?: number; lng?: number }
    | string
  order?: string | null
  status: StopStatus
  orderIndex: number
  visitedAt?: string | null // visita realizada (VISITADO o NO_COMPRO)
  deferredAt?: string | null // última vez que se dejó para repasar (VOLVER_MAS_TARDE)
}

export interface StopInput {
  client: string
  order?: string
  // El backend ubica la parada al final de la ruta e ignora este valor.
  orderIndex?: number
}

// Cliente que se puede sumar a un reparto: porque tiene un pedido o porque su zona se visita ese día.
export interface StopCandidate {
  key: string
  clientId: string
  orderId?: string
  name: string
  address?: string
  zone?: string
}

export interface GpsPosition {
  _id: string
  delivery: string
  lat: number
  lng: number
  at: string
  speed?: number | null
}

// Última posición conocida de un reparto (GET /deliveries/:id/positions/latest).
export type LatestPosition = Pick<GpsPosition, 'lat' | 'lng' | 'at' | 'speed'>

// Última visita completada de un cliente en otro día (GET /deliveries/:id/previous-visits).
export interface PreviousVisit {
  client: string
  delivery: string
  status: StopStatus
  visitedAt: string
}

// Pedidos recientes de un cliente, sin contar anulados (GET /deliveries/:id/client-orders).
export interface ClientOrderSummary {
  client: string
  count: number
  lastOrderAt: string
}

export interface GpsPositionInput {
  lat: number
  lng: number
  speed?: number | null
}
