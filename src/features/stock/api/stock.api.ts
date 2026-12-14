import { api } from '@/shared/api'
import type { Product } from '@/features/productos/types'
import type { InventoryMovement, MovementInput } from '../types'

export const stockApi = {
  listMovements: () => api.get<InventoryMovement[]>('/inventory'),
  listProducts: () => api.get<Product[]>('/products'),
  createMovement: (input: MovementInput) =>
    api.post<InventoryMovement>('/inventory/movements', input),
}
