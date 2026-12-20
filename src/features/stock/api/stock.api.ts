import { api } from '@/shared/api'
import type { Product } from '@/features/productos/types'
import type {
  Container,
  ContainerInput,
  InventoryMovement,
  MovementInput,
  Supply,
  TruckAction,
} from '../types'

export const stockApi = {
  listMovements: () => api.get<InventoryMovement[]>('/inventory'),
  listProducts: () => api.get<Product[]>('/products'),
  createMovement: (input: MovementInput) =>
    api.post<InventoryMovement>('/inventory/movements', input),

  listContainers: () => api.get<Container[]>('/containers'),
  createContainer: (input: ContainerInput) => api.post<Container>('/containers', input),
  registerEmpty: (id: string, quantity: number, reason?: string) =>
    api.post<Container>(`/inventory/containers/${id}/empty`, { quantity, reason }),
  moveTruck: (id: string, action: TruckAction, quantity: number) =>
    api.post<Container>(`/inventory/containers/${id}/truck`, { action, quantity }),
  fill: (container: string, quantity: number) =>
    api.post<Container>('/inventory/fillings', { container, quantity }),

  listSupplies: () => api.get<Supply[]>('/inventory/supplies'),
}
