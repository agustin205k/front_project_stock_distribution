import { api } from '@/shared/api'
import type { Delivery, DeliveryStop, DeliveryStatus, StopStatus } from '../types'

export const repartoApi = {
  listDeliveries: () => api.get<Delivery[]>('/deliveries'),
  updateStatus: (id: string, status: DeliveryStatus) =>
    api.patch<Delivery>(`/deliveries/${id}/status`, { status }),
  listStops: (deliveryId: string) => api.get<DeliveryStop[]>(`/deliveries/${deliveryId}/stops`),
  updateStopStatus: (stopId: string, status: StopStatus) =>
    api.patch<DeliveryStop>(`/deliveries/stops/${stopId}/status`, { status }),
}
