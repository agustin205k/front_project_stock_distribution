export type OrderStatus = 'PENDIENTE' | 'CONFIRMADO' | 'ANULADO'
export type PaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA' | 'FIADO'

export interface OrderItem {
  product: string
  quantity: number
  price: number
}

export interface Order {
  _id: string
  client?: { _id: string; name: string; phone?: string } | null
  customerName?: string
  customerPhone?: string
  items: Array<{ product: { _id: string; name: string } | string; quantity: number; price: number }>
  total: number
  status: OrderStatus
  paymentMethod?: PaymentMethod
  createdAt: string
}

export interface OrderInput {
  client?: string | null
  customerPhone: string
  items: OrderItem[]
  paymentMethod?: PaymentMethod
  note?: string
}
