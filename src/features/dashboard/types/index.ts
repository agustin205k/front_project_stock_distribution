import type { PaymentMethod } from '@/features/pedidos/types'

// Boleta tal como la devuelve GET /sales (solo los campos que usa el monitor).
export interface Sale {
  _id: string
  total: number
  paid: number
  paymentMethod: PaymentMethod
  createdAt: string
}

export interface SalesSummary {
  tickets: number
  sold: number
  collected: number
  onAccount: number
}

export interface DeliverySummary {
  total: number
  done: number
  pending: number
  revisit: number
  notBought: number
}

export interface DailyAlert {
  id: string
  text: string
  to: string
}
