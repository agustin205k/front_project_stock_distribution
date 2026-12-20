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

export interface LowStockProduct {
  _id: string
  name: string
  stock: number
  minStock: number
}

// Respuesta de GET /reports/daily.
export interface DailyReport {
  day: string
  sales: SalesSummary
  deliveries: DeliverySummary
  alerts: {
    pendingOrders: number
    lowStockProducts: LowStockProduct[]
  }
}

export interface DailyAlert {
  id: string
  text: string
  to: string
}
