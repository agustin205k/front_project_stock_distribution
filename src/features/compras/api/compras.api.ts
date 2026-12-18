import { api } from '@/shared/api'
import type { Purchase, PurchaseInput } from '../types'

export const comprasApi = {
  list: () => api.get<Purchase[]>('/purchases'),
  create: (input: PurchaseInput) => api.post<Purchase>('/purchases', input),
}
