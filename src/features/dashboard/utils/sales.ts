import type { Sale, SalesSummary } from '../types'

// `paid` puede superar al total si el cliente dejó plata de más: lo que queda a cuenta no es negativo.
export function summarizeSales(sales: Sale[]): SalesSummary {
  return sales.reduce<SalesSummary>(
    (summary, sale) => ({
      tickets: summary.tickets + 1,
      sold: summary.sold + sale.total,
      collected: summary.collected + sale.paid,
      onAccount: summary.onAccount + Math.max(0, sale.total - sale.paid),
    }),
    { tickets: 0, sold: 0, collected: 0, onAccount: 0 },
  )
}

export function formatMoney(amount: number): string {
  return amount.toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  })
}
