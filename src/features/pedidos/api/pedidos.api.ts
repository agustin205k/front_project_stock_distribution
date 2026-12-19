import { api } from '@/shared/api'
import type { DeliveryStop } from '@/features/reparto/types'
import type { OrderInput, Order, OrderStatus } from '../types'

export const pedidosApi = {
  list: () => api.get<Order[]>('/sales/orders'),
  create: (input: OrderInput) => api.post<Order>('/sales/orders', input),
  updateStatus: (id: string, status: OrderStatus) =>
    api.patch<Order>(`/sales/orders/${id}/status`, { status }),
  addToDelivery: (deliveryId: string, client: string, order: string, orderIndex: number) =>
    api.post<DeliveryStop>(`/deliveries/${deliveryId}/stops`, { client, order, orderIndex }),
  remove: (id: string) => api.del<void>(`/sales/orders/${id}`),
}
