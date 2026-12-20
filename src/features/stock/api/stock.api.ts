import { api } from '@/shared/api'
import type { Product } from '@/features/productos/types'
import type {
  Container,
  ContainerInput,
  ContainerUpdate,
  FillingResult,
  InventoryMovement,
  MovementInput,
  Supply,
  SupplyKind,
  TruckAction,
} from '../types'

export const stockApi = {
  listMovements: () => api.get<InventoryMovement[]>('/inventory'),
  listProducts: () => api.get<Product[]>('/products'),
  createMovement: (input: MovementInput) =>
    api.post<InventoryMovement>('/inventory/movements', input),

  listContainers: () => api.get<Container[]>('/containers'),
  createContainer: (input: ContainerInput) => api.post<Container>('/containers', input),
  updateContainer: (id: string, input: ContainerUpdate) =>
    api.patch<Container>(`/containers/${id}`, input),
  registerEmpty: (id: string, quantity: number, reason?: string) =>
    api.post<Container>(`/inventory/containers/${id}/empty`, { quantity, reason }),
  // Al descargar, `empty` son los vacíos que vuelven en el camión (suman a vacíos).
  moveTruck: (id: string, action: TruckAction, quantity: number, empty = 0) =>
    api.post<Container>(`/inventory/containers/${id}/truck`, { action, quantity, empty }),
  fill: (container: string, quantity: number) =>
    api.post<FillingResult>('/inventory/fillings', { container, quantity }),

  listSupplies: () => api.get<Supply[]>('/inventory/supplies'),
  createSupply: (kind: SupplyKind, minStock?: number) =>
    api.post<Supply>('/inventory/supplies', { kind, minStock }),
  loadSupply: (id: string, quantity: number, reason?: string) =>
    api.post<Supply>(`/inventory/supplies/${id}/load`, { quantity, reason }),
}
