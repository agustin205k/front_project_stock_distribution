
import { api } from '@/shared/api'
import type {
  Delivery,
  DeliveryInput,
  DeliveryStop,
  DeliveryStatus,
  Driver,
  GpsPosition,
  GpsPositionInput,
  ClientOrderSummary,
  PreviousVisit,
  LatestPosition,
  StopInput,
  StopStatus,
} from '../types'

function clientsQuery(clientIds?: string[]): string {
  return clientIds ? `?clients=${clientIds.join(',')}` : ''
}

export const repartoApi = {
  listDeliveries: () => api.get<Delivery[]>('/deliveries'),
  createDelivery: (input: DeliveryInput) => api.post<Delivery>('/deliveries', input),
  listDrivers: async () => {
    const users = await api.get<Driver[]>('/users')
    return users.filter((user) => user.role === 'repartidor' && user.active)
  },
  updateStatus: (id: string, status: DeliveryStatus) =>
    api.patch<Delivery>(`/deliveries/${id}/status`, { status }),
  listStops: (deliveryId: string) => api.get<DeliveryStop[]>(`/deliveries/${deliveryId}/stops`),
  createStop: (deliveryId: string, input: StopInput) =>
    api.post<DeliveryStop>(`/deliveries/${deliveryId}/stops`, input),
  // Sin `clientIds` el servidor usa los clientes de las paradas del reparto.
  listPreviousVisits: (deliveryId: string, clientIds?: string[]) =>
    api.get<PreviousVisit[]>(`/deliveries/${deliveryId}/previous-visits${clientsQuery(clientIds)}`),
  listClientOrders: (deliveryId: string, clientIds?: string[]) =>
    api.get<ClientOrderSummary[]>(`/deliveries/${deliveryId}/client-orders${clientsQuery(clientIds)}`),
  updateStopStatus: (stopId: string, status: StopStatus) =>
    api.patch<DeliveryStop>(`/deliveries/stops/${stopId}/status`, { status }),
  addPosition: (deliveryId: string, input: GpsPositionInput) =>
    api.post<GpsPosition>(`/deliveries/${deliveryId}/positions`, input),
  getLatestPosition: (deliveryId: string) =>
    api.get<LatestPosition | null>(`/deliveries/${deliveryId}/positions/latest`),
  listPositions: (deliveryId: string) =>
    api.get<GpsPosition[]>(`/deliveries/${deliveryId}/positions?limit=2000`),
}
