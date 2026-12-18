import type { Product } from '@/features/productos/types'
import type { PaymentMethod } from '@/features/pedidos/types'

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

export interface StoreOrderPayload {
  customerName: string
  customerPhone?: string
  address?: string
  lat?: number
  lng?: number
  note?: string
  paymentMethod?: PaymentMethod
  items: { product: string; quantity: number }[]
}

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

export async function createStoreOrder(payload: StoreOrderPayload): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/store/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const text = await response.text()
  const data: unknown = text ? JSON.parse(text) : null

  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'message' in data
        ? String((data as { message: unknown }).message)
        : `Error ${response.status}`
    throw new Error(message)
  }
}
