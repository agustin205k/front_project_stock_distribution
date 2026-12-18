import { api } from '@/shared/api'
import type { OrderInput, Order, OrderStatus } from '../types'

export const pedidosApi = {
  list: () => api.get<Order[]>('/sales/orders'),
  create: (input: OrderInput) => api.post<Order>('/sales/orders', input),
  updateStatus: (id: string, status: OrderStatus) =>
    api.patch<Order>(`/sales/orders/${id}/status`, { status }),
  updatePhone: (id: string, customerPhone: string) =>
    api.patch<Order>(`/sales/orders/${id}`, { customerPhone }),
  remove: (id: string) => api.del<void>(`/sales/orders/${id}`),
}
