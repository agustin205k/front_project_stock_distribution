import { api } from '@/shared/api'
import type { Product, ProductInput } from '../types'

export const productosApi = {
  list: () => api.get<Product[]>('/products'),
  create: (input: ProductInput) => api.post<Product>('/products', input),
  remove: (id: string) => api.del<void>(`/products/${id}`),
}
