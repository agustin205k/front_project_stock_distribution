import { api } from '@/shared/api'
import type {
  Delivery,
  DeliveryInput,
  DeliveryStop,
  DeliveryStatus,
  Driver,
  GpsPosition,
  GpsPositionInput,
  LatestPosition,
  StopInput,
  StopStatus,
} from '../types'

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
  updateStopStatus: (stopId: string, status: StopStatus) =>
    api.patch<DeliveryStop>(`/deliveries/stops/${stopId}/status`, { status }),
  addPosition: (deliveryId: string, input: GpsPositionInput) =>
    api.post<GpsPosition>(`/deliveries/${deliveryId}/positions`, input),
  getLatestPosition: (deliveryId: string) =>
    api.get<LatestPosition | null>(`/deliveries/${deliveryId}/positions/latest`),
  listPositions: (deliveryId: string) =>
    api.get<GpsPosition[]>(`/deliveries/${deliveryId}/positions?limit=2000`),
}
