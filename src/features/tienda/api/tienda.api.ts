import type { Product } from '@/features/productos/types'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export async function listStoreProducts(): Promise<Product[]> {
  const response = await fetch(`${API_BASE_URL}/store/products`)
  const text = await response.text()
  const data: unknown = text ? JSON.parse(text) : null

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data
        ? String((data as { message: unknown }).message)
        : `Error ${response.status}`
    throw new Error(message)
  }

  return data as Product[]
}
