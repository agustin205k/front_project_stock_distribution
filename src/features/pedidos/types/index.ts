export type OrderStatus = 'PENDIENTE' | 'CONFIRMADO' | 'ANULADO'
export type PaymentMethod = 'EFECTIVO' | 'TRANSFERENCIA' | 'FIADO'

export interface OrderItem {
  product: string
  quantity: number
  price: number
}

export interface Order {
  _id: string
  client?: { _id: string; name: string; phone?: string; address?: string } | null
  customerName?: string
  customerPhone?: string
  address?: string
  // product llega en null si el producto se borró; name es el nombre guardado al hacer el pedido.
  items: Array<{
    product: { _id: string; name: string } | string | null
    name?: string
    quantity: number
    price: number
  }>
  total: number
  status: OrderStatus
  paymentMethod?: PaymentMethod
  note?: string
  createdAt: string
}

export interface OrderInput {
  client?: string | null
  items: OrderItem[]
  paymentMethod?: PaymentMethod
  note?: string
}
