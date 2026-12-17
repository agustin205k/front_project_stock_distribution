import { api } from '@/shared/api'
import type { Product, ProductInput } from '../types'

export const productosApi = {
  list: () => api.get<Product[]>('/products'),
  create: (input: ProductInput) => api.post<Product>('/products', input),
  update: (id: string, input: Partial<ProductInput>) => api.patch<Product>(`/products/${id}`, input),
  remove: (id: string) => api.del<void>(`/products/${id}`),
}
